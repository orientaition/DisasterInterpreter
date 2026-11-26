import { COOLING_CENTER_API_SERVICE_KEY, COOLING_CENTER_API_BASE_URL } from "../config/disasterApi";
import { distanceKm } from "./locationService";

// 좌표 범위(bounding box)로 조회하기 때문에, 행정구역 개편으로 지역명이 바뀌어도
// (예: "인천광역시 제물포구" 같은 신설/개편 구역) 영향을 받지 않습니다 — 이름이 아니라
// 좌표로만 찾기 때문입니다.
const SEARCH_DELTA_DEG = 0.05; // 대략 ±5km

/**
 * 기준 좌표(anchorLat, anchorLon) 주변의 실시간 무더위쉼터를 조회해 가장 가까운 곳을 반환합니다.
 * 키가 없거나 실패하면 null을 반환합니다 — 호출하는 쪽에서 정적 데이터로 대체하세요.
 * @param {number} anchorLat
 * @param {number} anchorLon
 * @returns {Promise<{name:string, lat:number, lon:number, distanceKm:number}|null>}
 */
// 좌표별로 진행 중인 요청을 기억해서, 같은 좌표로 짧은 시간에 중복 요청이 나가면
// 새로 쏘지 않고 그 결과를 같이 기다립니다 (개발 중 화면 재렌더링 등으로 중복 호출이
// 나가 서버 속도 제한에 걸리는 것을 방지).
const inFlightRequests = new Map();

export async function fetchLiveCoolingCenter(anchorLat, anchorLon) {
  if (!COOLING_CENTER_API_SERVICE_KEY) return null; // 키 미설정 — 정적 데이터 사용 (정상)

  const cacheKey = `${anchorLat.toFixed(4)},${anchorLon.toFixed(4)}`;
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const promise = (async () => {
    const params = new URLSearchParams({
      serviceKey: COOLING_CENTER_API_SERVICE_KEY,
      numOfRows: "20",
      returnType: "json",
      startLat: String(anchorLat - SEARCH_DELTA_DEG),
      endLat: String(anchorLat + SEARCH_DELTA_DEG),
      startLot: String(anchorLon - SEARCH_DELTA_DEG),
      endLot: String(anchorLon + SEARCH_DELTA_DEG),
    });

    try {
      const res = await fetch(`${COOLING_CENTER_API_BASE_URL}?${params.toString()}`);
      if (!res.ok) throw new Error(`무더위쉼터 API http ${res.status}`);
      const data = await res.json();
      const items = data.body ?? [];
      if (!Array.isArray(items) || items.length === 0) return null;

      const anchor = { lat: anchorLat, lon: anchorLon };
      let nearest = null;
      for (const item of items) {
        if (typeof item.LA !== "number" || typeof item.LO !== "number") continue;
        const dist = distanceKm(anchor, { lat: item.LA, lon: item.LO });
        if (!nearest || dist < nearest.distanceKm) {
          nearest = { name: item.RSTR_NM, lat: item.LA, lon: item.LO, distanceKm: dist };
        }
      }
      return nearest;
    } catch (e) {
      console.error("[실시간 무더위쉼터 조회 실패 — 정적 데이터로 대체]", e.message || e);
      return null;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}
