import { DISASTER_API_SERVICE_KEY, DISASTER_API_BASE_URL } from "../config/disasterApi";
import { sampleAlerts, MSG_TYPES } from "../data/sampleAlerts";

// ✅ 필드명 확인 완료 (실제 응답으로 검증함, 2026-07)
// 실제 API 응답 예시:
// { "header": {...}, "body": [
//   { "MSG_CN": "...", "RCPTN_RGN_NM": "경기도 김포시", "CRT_DT": "2023/09/19 12:22:17",
//     "SN": "205355", "EMRG_STEP_NM": "안전안내", "DST_SE_NM": "기타", ... } ] }
//
// ⚠️ 다만 EMRG_STEP_NM / DST_SE_NM은 "안전안내"/"기타"처럼 뭉뚱그려진 값이 많아서,
// 실종경보문자·재난유형(산사태/호우/폭염 등)까지는 필드만으로 못 가르고, 문자 내용(MSG_CN)
// 안의 키워드로 추정합니다. 100% 정확하진 않지만 데모 목적으로는 충분한 수준입니다.

const MISSING_PATTERN = /실종|찾습니다|배회/;
const DISASTER_KEYWORDS = {
  산사태: /산사태/,
  호우: /호우|침수|폭우/,
  폭염: /폭염/,
  지진: /지진/,
  태풍: /태풍/,
  화재: /화재/,
};
const SEVERITY_PATTERN = /위급|경보|경계|주의보?/;

function guessMsgType(msgCn, emrgStepNm) {
  if (MISSING_PATTERN.test(msgCn)) return MSG_TYPES.MISSING;
  if ((emrgStepNm || "").includes("안전안내")) return MSG_TYPES.SAFETY;
  return MSG_TYPES.EMERGENCY;
}

function guessDisasterType(msgCn, msgType) {
  for (const [type, pattern] of Object.entries(DISASTER_KEYWORDS)) {
    if (pattern.test(msgCn)) return type;
  }
  if (msgType === MSG_TYPES.MISSING) return "실종";
  return "안전안내";
}

function guessSeverity(msgCn, emrgStepNm) {
  const match = msgCn.match(SEVERITY_PATTERN);
  if (match) return match[0].replace("보", ""); // "주의보"→"주의" 등 우리 라벨 체계에 맞춤
  return emrgStepNm || "안내";
}

function mapApiItemToAlert(item) {
  const msgCn = item.MSG_CN || "";
  const emrgStepNm = item.EMRG_STEP_NM || "";
  const msgType = guessMsgType(msgCn, emrgStepNm);
  return {
    id: String(item.SN),
    createdAt: (item.CRT_DT || "").replace(/\//g, "-"), // "2023/09/19 12:22:17" → "2023-09-19 12:22:17"
    region: (item.RCPTN_RGN_NM || "지역 정보 없음").trim(),
    msgType,
    disasterType: guessDisasterType(msgCn, msgType),
    severity: guessSeverity(msgCn, emrgStepNm),
    rawText: msgCn,
  };
}

/**
 * 최근 24시간 안에 온 재난문자만 남깁니다. createdAt이 없거나 파싱이 안 되면
 * (샘플 데이터 등) 안전하게 포함시킵니다 — 필터 때문에 화면이 비지 않도록.
 * @param {Array} alerts
 */
export function filterAlertsWithin24Hours(alerts) {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return alerts.filter((alert) => {
    const t = Date.parse(alert.createdAt);
    if (Number.isNaN(t)) return true;
    return t >= cutoff;
  });
}

/**
 * 실제 API에서 최신 재난문자를 가져옵니다. 서비스키가 없거나 요청이 실패하면
 * 자동으로 내장 샘플 데이터로 대체됩니다 — 항상 뭔가는 화면에 표시됩니다.
 *
 * 이미 요청이 진행 중이면 새로 쏘지 않고 그 결과를 같이 기다립니다 — 화면 재렌더링/
 * 개발 중 Fast Refresh 등으로 같은 요청이 짧은 시간에 중복으로 나가면 서버가
 * 속도 제한으로 판단해 JSON 대신 에러 페이지를 돌려주는 경우가 있어 이를 방지합니다.
 */
let inFlightRequest = null;

// 실패하거나(JSON 파싱 오류 등), 응답은 왔지만 말이 안 되는 값(totalCount가 갑자기
// 비정상적으로 작아지는 등 — 서버가 순간적으로 불안정한 응답을 준 경우)이면 한 번 더
// 시도합니다. 그래도 안 되면 최종적으로 샘플 데이터로 대체됩니다.
async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`disaster api http ${res.status}`);
  return res.json();
}

async function fetchJsonWithRetry(url, retries = 1, delayMs = 400) {
  try {
    return await fetchJson(url);
  } catch (e) {
    if (retries <= 0) throw e;
    await new Promise((r) => setTimeout(r, delayMs));
    return fetchJsonWithRetry(url, retries - 1, delayMs);
  }
}

/**
 * fetchLatestAlerts()의 결과가 실시간 데이터인지, 실패해서 샘플로 대체된 것인지 구분합니다.
 * (fetchLatestAlerts는 실패 시 항상 sampleAlerts를 그 참조 그대로 반환하므로 참조 비교로 판별 가능)
 */
export function isSampleFallback(alerts) {
  return alerts === sampleAlerts;
}

export async function fetchLatestAlerts() {
  if (!DISASTER_API_SERVICE_KEY) {
    return sampleAlerts; // 키 미설정 — 데모 데이터 사용 (정상 동작)
  }
  if (inFlightRequest) {
    return inFlightRequest; // 이미 진행 중인 요청의 결과를 그대로 공유
  }
  inFlightRequest = (async () => {
    try {
      const numOfRows = 300;
      // 1단계: totalCount만 확인하기 위한 가벼운 호출 (numOfRows=1)
      // ⚠️ pageNo=1은 가장 오래된 기록부터 주는 것으로 보입니다(실측 결과 2023년 데이터 확인).
      // 최신 데이터를 보려면 전체 건수 기준 "마지막 페이지"를 요청해야 합니다.
      const countUrl = `${DISASTER_API_BASE_URL}?serviceKey=${DISASTER_API_SERVICE_KEY}&pageNo=1&numOfRows=1&returnType=json`;
      let countData = await fetchJsonWithRetry(countUrl);
      let totalCount = countData.totalCount ?? 0;
      // 서버가 순간적으로 불안정한 응답을 줄 때, 이 API는 원래 몇만 건 단위라 갑자기
      // 비정상적으로 작은 값이 오면 재시도합니다 (JSON 자체는 파싱됐지만 신뢰할 수 없는 값).
      if (totalCount > 0 && totalCount < 1000) {
        await new Promise((r) => setTimeout(r, 400));
        countData = await fetchJsonWithRetry(countUrl);
        totalCount = countData.totalCount ?? totalCount;
      }
      if (!totalCount) return sampleAlerts;
      const lastPage = Math.max(1, Math.ceil(totalCount / numOfRows));
      console.log(`[재난문자 API] totalCount=${totalCount}, 최신 데이터를 위해 pageNo=${lastPage} 요청`);

      // 2단계: 마지막 페이지(=최신 데이터) 요청
      const url = `${DISASTER_API_BASE_URL}?serviceKey=${DISASTER_API_SERVICE_KEY}&pageNo=${lastPage}&numOfRows=${numOfRows}&returnType=json`;
      const data = await fetchJsonWithRetry(url);
      const items = data.body ?? [];
      if (!Array.isArray(items) || items.length === 0) return sampleAlerts;
      // 24시간 필터는 "진짜 최신 데이터"에만 적용합니다 — 샘플 데이터는 날짜가 고정돼 있어
      // 여기 적용하면 데모용 baseline이 통째로 사라져 버립니다.
      return filterAlertsWithin24Hours(items.map(mapApiItemToAlert));
    } catch (e) {
      console.error("[재난문자 API 연동 실패 — 샘플 데이터로 대체]", e.message || e);
      return sampleAlerts;
    } finally {
      inFlightRequest = null;
    }
  })();
  return inFlightRequest;
}
