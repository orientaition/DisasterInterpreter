// data.go.kr에서 "행정안전부_긴급재난문자" API 활용 신청 후 발급받는 서비스키를 넣으세요.
// (https://www.data.go.kr/data/15134001/openapi.do)
// 키가 비어 있으면 앱은 자동으로 내장 샘플 데이터(sampleAlerts.js)를 사용합니다 —
// 즉 이 값을 채우지 않아도 앱은 정상 동작합니다 (재현성 요건 대응).
export const DISASTER_API_SERVICE_KEY = "";

export const DISASTER_API_BASE_URL =
  "https://www.safetydata.go.kr/V2/api/DSSP-IF-00247"; // ✅ 실제 응답으로 확인 완료 (2026-07)

// 폴링 주기 (ms). 서비스키 일일 호출량이 보통 1000건으로 제한되어 있어서,
// 너무 짧게 잡으면 폴링만으로 하루 한도를 다 써버립니다. 5분 간격이면
// 하루 최대 288회 정도라 여유 있게 남습니다.
export const POLL_INTERVAL_MS = 300000; // 5분

// 행정안전부_무더위쉼터 (실시간) — 좌표 범위(bounding box)로 조회 가능해서
// 지역명 매칭 문제(행정구역 개편 등) 없이 바로 씁니다.
// 키가 비어 있으면 자동으로 nearbyFacilities.js의 정적 데이터를 사용합니다.
export const COOLING_CENTER_API_SERVICE_KEY = "";
export const COOLING_CENTER_API_BASE_URL =
  "https://www.safetydata.go.kr/V2/api/DSSP-IF-10942"; // ✅ 실제 응답으로 확인 완료 (2026-08)
