import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import Constants from "expo-constants";

// 앱이 켜져 있을 때도(포그라운드) 알림을 화면에 배너로 보여주도록 설정합니다.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * 알림 권한을 요청하고, 이 기기 전용 Expo 푸시 토큰을 발급받습니다.
 * GitHub Actions 스크립트가 이 토큰으로 알림을 보낼 수 있습니다.
 * @returns {Promise<string|null>} 실패하거나 거부하면 null
 */
export async function registerForPushNotifications() {
  if (Platform.OS === "android") {
    // 안드로이드 8+ 는 알림 채널이 있어야 소리·진동이 정상 동작합니다.
    await Notifications.setNotificationChannelAsync("default", {
      name: "재난문자 알림",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== "granted") {
    const result = await Notifications.requestPermissionsAsync();
    status = result.status;
  }
  if (status !== "granted") return null;

  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    return token;
  } catch (e) {
    console.error("[푸시 토큰 발급 실패]", e.message || e);
    return null;
  }
}
