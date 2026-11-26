import { Alert, Linking } from "react-native";

// 네이버맵 URL Scheme은 호출하는 앱을 식별하는 appname이 필수입니다 (app.json의 android.package와 동일하게 맞춤)
const APP_NAME = "com.disasterinterpreter.app";

async function tryOpen(url, notInstalledMsg) {
  try {
    await Linking.openURL(url);
  } catch (e) {
    Alert.alert("앱을 열 수 없어요", notInstalledMsg);
  }
}

function openKakaoMap(facility) {
  const url = `kakaomap://route?ep=${facility.lat},${facility.lon}&by=CAR`;
  tryOpen(url, "카카오맵 앱이 설치되어 있지 않은 것 같아요.");
}

function openNaverMap(facility) {
  const url = `nmap://route/car?dlat=${facility.lat}&dlng=${facility.lon}&dname=${encodeURIComponent(
    facility.name
  )}&appname=${APP_NAME}`;
  tryOpen(url, "네이버지도 앱이 설치되어 있지 않은 것 같아요.");
}

function openTmap(facility) {
  const url = `tmap://route?goalx=${facility.lon}&goaly=${facility.lat}&goalname=${encodeURIComponent(
    facility.name
  )}`;
  tryOpen(url, "티맵 앱이 설치되어 있지 않은 것 같아요.");
}

/**
 * MapPickerModal에서 사용자가 고른 앱 키로 해당 지도 앱을 엽니다.
 * @param {"kakao"|"naver"|"tmap"} appKey
 * @param {{name:string, lat:number, lon:number}} facility
 */
export function openMapApp(appKey, facility) {
  if (appKey === "kakao") return openKakaoMap(facility);
  if (appKey === "naver") return openNaverMap(facility);
  if (appKey === "tmap") return openTmap(facility);
}
