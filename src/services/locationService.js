import * as Location from "expo-location";
import { NEARBY_FACILITIES } from "../data/nearbyFacilities";

// TTAK.KO-12.0414 (AI 서비스 개인정보보호 프레임워크) 반영 지점:
// 위치정보는 이 파일 안에서만 쓰이고, 어떤 서버로도 전송되지 않습니다.
// 가장 가까운 시설을 찾는 계산도 전부 폰 안에서(on-device) 이루어집니다.

/**
 * 위치 권한을 요청합니다. 거부해도 앱은 정상 동작합니다(시설 안내만 생략됨).
 * @returns {Promise<boolean>} 승인 여부
 */
export async function requestLocationPermission() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === "granted";
}

/**
 * 현재 위치를 가져옵니다. 배터리·정확도 부담을 줄이기 위해 "저정밀도"만 요청합니다
 * (동/구 단위 판별에는 충분하고, 정확한 GPS 좌표까지는 필요 없음).
 */
export async function getCurrentLocation() {
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Low,
  });
  return { lat: pos.coords.latitude, lon: pos.coords.longitude };
}

/**
 * 좌표를 실제 행정구역명(시/도, 시/군/구 등)으로 바꿉니다 (역지오코딩).
 * 기기 OS가 제공하는 기능이라 별도 외부 API 호출이 없습니다.
 * Android/iOS마다 city/region/subregion에 정보가 나뉘어 담기는 방식이 달라서,
 * 존재하는 필드를 최대한 모아 후보 목록으로 반환합니다.
 * @returns {Promise<string[]>} 예: ["서울특별시", "관악구"]
 */
export async function getUserRegionTokens() {
  const loc = await getCurrentLocation();
  const results = await Location.reverseGeocodeAsync({ latitude: loc.lat, longitude: loc.lon });
  const place = results?.[0];
  if (!place) return [];
  return [place.region, place.city, place.subregion, place.district].filter(Boolean);
}

// 시/도/구/군 같은 행정구역 접미사를 뺀 "핵심 지명"으로 비교합니다.
// 이렇게 하면 "광주광역시"(GPS가 주는 옛 이름)와 "전남광주통합특별시"(행정통합 후 새 이름)처럼
// 표기가 달라져도 "광주"라는 핵심 지명이 같으면 매칭됩니다.
const REGION_SUFFIXES = ["특별자치시", "특별자치도", "통합특별시", "광역시", "특별시", "자치시", "자치도", "시", "도", "군", "구"];

function coreRegionName(token) {
  for (const suffix of REGION_SUFFIXES) {
    // 접미사를 뗀 나머지가 너무 짧으면("남구"→"남") 오히려 오탐 위험이 커서 그대로 둡니다.
    if (token.endsWith(suffix) && token.length - suffix.length >= 2) {
      return token.slice(0, -suffix.length);
    }
  }
  return token;
}

/**
 * 폰 GPS가 알려주는 지역명은 행정구역 개편 전 옛 이름일 수 있습니다(예: "광주광역시" →
 * 실제로는 "전남광주통합특별시"). 화면에 보여줄 땐 실제 데이터(nearbyFacilities.js)에
 * 있는 정식 이름으로 바꿔서 보여줍니다 — 시/도와 시/군/구 핵심 지명이 "둘 다" 일치할 때만
 * 채택합니다(구/군 이름만 보고 다른 도시와 혼동하는 걸 방지하기 위함, 예전에 "광주 북구"가
 * "대구 북구"로 잘못 매칭됐던 문제와 같은 종류의 버그를 막기 위한 조치입니다).
 * 매칭되는 정식 이름이 없으면 GPS가 준 원래 값을 그대로 보여줍니다.
 * @param {string[]} tokens - getUserRegionTokens()의 결과
 */
export function getCanonicalRegionLabel(tokens) {
  if (!tokens || tokens.length === 0) return "";
  const cores = tokens.map(coreRegionName);
  for (const region of Object.keys(NEARBY_FACILITIES)) {
    const [prov, city] = region.split(" ");
    if (!prov || !city) continue;
    const provCore = coreRegionName(prov);
    const cityCore = coreRegionName(city);
    const provMatch = cores.some((c) => c === provCore || provCore.includes(c) || c.includes(provCore));
    const cityMatch = cores.some((c) => c === cityCore || cityCore.includes(c) || c.includes(cityCore));
    if (provMatch && cityMatch) return region;
  }
  return tokens.join(" ");
}

/**
 * 재난문자 배열을 사용자 지역 토큰과 매칭되는 것만 남깁니다.
 * 지역 토큰이 없으면(위치 조회 실패 등) 필터링 없이 전체를 그대로 반환합니다 —
 * 위치 정보가 없다고 화면이 비어버리는 것보다는 전체를 보여주는 게 안전합니다.
 * "전국" 대상 문자는 지역과 무관하게 항상 포함시킵니다.
 * @param {Array} alerts
 * @param {string[]} regionTokens
 */
export function filterAlertsByRegion(alerts, regionTokens) {
  if (!regionTokens || regionTokens.length === 0) return alerts;
  const cores = regionTokens.map(coreRegionName);
  return alerts.filter((alert) => {
    if (alert.region.includes("전국")) return true; // 전국 대상은 지역 무관 항상 노출
    return cores.some((core) => alert.region.includes(core));
  });
}

// 두 좌표 사이 거리(km) — Haversine 공식
export function distanceKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 시설 목록에 사용자 위치 기준 실제 거리를 붙입니다. 시설을 "찾는" 게 아니라,
 * 이미 정해진 시설(재난문자의 지역 기준)까지 사용자가 얼마나 먼지 참고용으로 계산합니다.
 * (데모 데이터가 3개 지역뿐이라, 예전처럼 "전국 검색 중 최단거리"로 고르면 문자 내용과
 * 무관한 지역의 시설이 뽑히는 문제가 있어 이 방식으로 바꿨습니다.)
 * @param {Array} facilities - getFacilitiesForAlert(alert)의 결과
 * @param {{lat:number, lon:number}|null} userLocation - 없으면 거리 없이 그대로 반환
 */
export function withDistance(facilities, userLocation) {
  if (!userLocation) return facilities;
  return facilities.map((f) => ({ ...f, distanceKm: distanceKm(userLocation, f) }));
}
