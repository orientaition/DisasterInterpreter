import { Share } from "react-native";

/**
 * 공유 메시지를 만듭니다. 카카오맵 "웹 링크" 형태를 쓰는 이유는, 받는 사람이
 * 지도 앱이 없어도 브라우저로 바로 열어볼 수 있는 범용 링크이기 때문입니다.
 */
function buildShareMessage(plainText, facility, language) {
  const mapUrl = `https://map.kakao.com/link/to/${encodeURIComponent(facility.name)},${facility.lat},${facility.lon}`;
  if (language === "en") {
    return `[Disaster Alert] ${plainText}\n\n📍 Directions to ${facility.name}: ${mapUrl}`;
  }
  return `[재난 안내] ${plainText}\n\n📍 ${facility.name} 가는 길: ${mapUrl}`;
}

/**
 * OS 기본 공유 시트를 띄웁니다 (카카오톡/문자/인스타그램 등 설치된 앱이 자동으로 나열됨).
 * @param {string} plainText - 쉬운말로 변환된 재난 안내 문구
 * @param {{name:string, lat:number, lon:number}} facility
 * @param {"ko"|"en"} language
 */
export async function shareFacilityRoute(plainText, facility, language = "ko") {
  const message = buildShareMessage(plainText, facility, language);
  try {
    await Share.share({ message });
  } catch (e) {
    // 사용자가 공유를 취소한 경우 등 — 별도 처리 불필요
  }
}
