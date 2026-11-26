import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { Vibration } from "react-native";
import * as Speech from "expo-speech";
import { strings } from "../i18n/strings";
import { MSG_TYPES } from "../data/sampleAlerts";
import { registerForPushNotifications } from "../services/pushService";

// TTAK.KO-08.0057 (정보취약계층 UI 접근성 요구사항) 기반 전역 설정
// 모든 화면은 이 컨텍스트의 값을 읽어 글자크기/색상/언어/알림방식을 일관되게 반영해야 합니다.

const AccessibilityContext = createContext(null);

export const FONT_SIZES = { NORMAL: 16, LARGE: 20, XLARGE: 26 };
export const NOTIFY_MODES = { SOUND: "sound", VIBRATE: "vibrate", MUTE: "mute" };
export const COLOR_MODES = { DEFAULT: "default", COLORBLIND: "colorblind" };
export const LANGUAGES = { KO: "ko", EN: "en" };

// 사용자가 받아보고 싶은 재난문자 종류 (기본값: 전부 받음)
export const ALL_MSG_TYPES = Object.values(MSG_TYPES);

// 색맹·색약 모드 팔레트: 위험/주의/안전을 색상에만 의존하지 않고
// 채도·명도 대비를 크게 벌린 팔레트로 전환 (적록 구분 문제 대응)
export const PALETTES = {
  [COLOR_MODES.DEFAULT]: { danger: "#D0342C", warning: "#E8A33D", safe: "#2E7D32", accent: "#0072B2", bg: "#FFFFFF", text: "#111111" },
  [COLOR_MODES.COLORBLIND]: { danger: "#000000", warning: "#0072B2", safe: "#F0E442", accent: "#0072B2", bg: "#FFFFFF", text: "#000000" },
};

export function AccessibilityProvider({ children }) {
  const [fontSize, setFontSize] = useState(FONT_SIZES.LARGE);
  const [notifyMode, setNotifyMode] = useState(NOTIFY_MODES.SOUND);
  const [colorMode, setColorMode] = useState(COLOR_MODES.DEFAULT);
  const [language, setLanguage] = useState(LANGUAGES.KO);
  const [enabledMsgTypes, setEnabledMsgTypes] = useState(ALL_MSG_TYPES);
  const [regionFilterEnabled, setRegionFilterEnabled] = useState(true); // 내 지역 재난문자만 보기 (기본 켜짐)
  const [autoOpenEnabled, setAutoOpenEnabled] = useState(true); // 긴급재난문자 도착 시 자동으로 열기 (기본 켜짐)
  const [pushToken, setPushToken] = useState(null); // 이 기기의 Expo 푸시 토큰 (GitHub Actions에 등록할 값)

  // 앱 시작 시 한 번 알림 권한을 요청하고 토큰을 발급받습니다.
  useEffect(() => {
    registerForPushNotifications().then(setPushToken);
  }, []);

  function toggleMsgType(msgType) {
    setEnabledMsgTypes((prev) =>
      prev.includes(msgType) ? prev.filter((m) => m !== msgType) : [...prev, msgType]
    );
  }

  const palette = PALETTES[colorMode];
  const t = strings[language];

  // 분석 완료 등 알림이 필요한 순간에 호출합니다.
  // 소리 모드 → 결과를 음성으로 읽어줌 / 진동 모드 → 짧게 진동 / 무음 → 아무 반응 없음
  const notify = useCallback(
    (spokenText) => {
      if (notifyMode === NOTIFY_MODES.SOUND) {
        Speech.speak(spokenText, { language: language === "ko" ? "ko-KR" : "en-US" });
      } else if (notifyMode === NOTIFY_MODES.VIBRATE) {
        Vibration.vibrate(300); // 짧게 한 번
      }
      // MUTE는 아무 것도 하지 않음
    },
    [notifyMode, language]
  );

  return (
    <AccessibilityContext.Provider
      value={{
        fontSize, setFontSize,
        notifyMode, setNotifyMode,
        colorMode, setColorMode,
        language, setLanguage,
        enabledMsgTypes, toggleMsgType,
        regionFilterEnabled, setRegionFilterEnabled,
        autoOpenEnabled, setAutoOpenEnabled,
        pushToken,
        palette, t, notify,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error("useAccessibility must be used within AccessibilityProvider");
  return ctx;
}
