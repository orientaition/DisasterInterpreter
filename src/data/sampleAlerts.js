// 재현성(외부 의존 없이 실행) 요건을 위해 데모용 샘플 재난문자를 내장합니다.
// 필드 구조는 행정안전부_긴급재난문자 오픈API 스펙을 참고해 단순화했습니다.
// (https://www.data.go.kr/data/15134001/openapi.do)
// 실 서비스 전환 시 이 파일 대신 해당 API 응답을 동일 shape으로 매핑하세요.
//
// msgType: 실제 대한민국 재난문자는 긴급성에 따라 위급재난문자/긴급재난문자/
// 안전안내문자/실종경보문자로 나뉩니다. 설정 화면에서 이 중 원하는 종류만
// 받아보도록 필터링할 수 있게 msgType 필드를 추가했습니다.
//
// 시각은 "지금으로부터 N분/시간 전"으로 매번 계산해서 넣습니다 — 데모/시연을
// 언제 하더라도 항상 방금 온 문자처럼 자연스럽게 보이도록 하기 위함입니다.

export const MSG_TYPES = {
  EMERGENCY: "긴급재난문자",
  SAFETY: "안전안내문자",
  MISSING: "실종경보문자",
};

// n분 전 시각을 ISO 문자열과 "MM.DD. HH:MM" 표시용 문자열로 반환
function minutesAgo(n) {
  const d = new Date(Date.now() - n * 60 * 1000);
  const iso = d.toISOString();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return { iso, label: `${mm}.${dd}. ${hh}:${min}` };
}

const t1 = minutesAgo(12); // 12분 전
const t2 = minutesAgo(47); // 47분 전
const t3 = minutesAgo(95); // 1시간 35분 전
const t4 = minutesAgo(180); // 3시간 전
const t5 = minutesAgo(230); // 3시간 50분 전

export const sampleAlerts = [
  {
    id: "1",
    createdAt: t1.iso,
    region: "서울특별시 관악구",
    msgType: MSG_TYPES.EMERGENCY,
    disasterType: "산사태",
    severity: "경계",
    // 원문: 실제 재난문자는 행정 용어·약어가 많아 그대로 이해하기 어렵습니다.
    rawText: `[관악구청] ${t1.label} 관악구 신림동·삼성동 일대 산사태 위험 2단계(경계) 발령. 급경사지·옹벽 인근 주민은 즉시 대피소로 사전대피 바랍니다. 이재민 발생 시 관할 동주민센터로 신고 바랍니다.`,
  },
  {
    id: "2",
    createdAt: t2.iso,
    region: "부산광역시 해운대구",
    msgType: MSG_TYPES.EMERGENCY,
    disasterType: "호우",
    severity: "주의",
    rawText: `[부산지방기상청] ${t2.label} 해운대구 호우주의보 발효. 시간당 30mm 이상 강한 비 예상. 하천변·지하차도·저지대 통행을 자제하시고 급류에 주의하시기 바랍니다.`,
  },
  {
    id: "3",
    createdAt: t3.iso,
    region: "대전광역시 유성구",
    msgType: MSG_TYPES.EMERGENCY,
    disasterType: "폭염",
    severity: "경보",
    rawText: `[유성구청] ${t3.label} 유성구 폭염경보 발효(체감 35도 이상). 논밭 작업·야외활동을 자제하시고, 냉방시설이 없는 경우 무더위쉼터를 이용하시기 바랍니다. 어르신·야외근로자는 물을 자주 드세요.`,
  },
  {
    id: "4",
    createdAt: t4.iso,
    region: "서울특별시 관악구",
    msgType: MSG_TYPES.SAFETY,
    disasterType: "안전안내",
    severity: "안내",
    rawText: `[관악구청] ${t4.label} 관악구청 앞 신림로 상수도 정비공사로 3일간(오늘~모레) 1개 차로 통제됩니다. 인근 통행 시 서행하시고 우회도로를 이용하시기 바랍니다.`,
  },
  {
    id: "5",
    createdAt: t5.iso,
    region: "부산광역시 해운대구",
    msgType: MSG_TYPES.MISSING,
    disasterType: "실종",
    severity: "긴급",
    rawText: `[부산해운대경찰서] ${t5.label} 해운대구 우동에서 실종된 김OO양(7세, 노란색 반팔티, 청바지)을 찾습니다. 목격 시 즉시 112로 신고해 주시기 바랍니다.`,
  },
];

// AI 변환기가 채워야 할 목표 shape (참고용 — 실제 값은 aiService.js가 생성)
// {
//   plainText: "쉬운말로 재구성된 문장",
//   actionSteps: ["지금 해야 할 일 1", "지금 해야 할 일 2"],
// }
