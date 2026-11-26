// app.json 대신 app.config.js를 씁니다 — EAS가 빌드 중에 자동으로 넣어주는
// EAS_BUILD_PROFILE 값을 읽어서, "preview"(컴퓨터 없이 켜는 완성본) 빌드일 때만
// 패키지 이름과 앱 이름을 다르게 줍니다. 이러면 개발용 앱(dev-client)과 완성본 앱이
// 안드로이드에서 "서로 다른 앱"으로 인식돼서, 하나 설치한다고 다른 하나가 지워지지 않습니다.
const fs = require("fs");
const path = require("path");

const isPreview = process.env.EAS_BUILD_PROFILE === "preview";
// google-services.json은 개인 Firebase 프로젝트 키가 담겨 있어 제출용 소스코드에는
// 포함하지 않았습니다 — 파일이 없어도 빌드가 깨지지 않도록 존재 여부를 직접 확인합니다.
// (이 파일이 없으면 푸시 알림만 동작하지 않고, 나머지 핵심 기능은 그대로 정상 작동합니다.)
const hasGoogleServicesFile = fs.existsSync(path.join(__dirname, "google-services.json"));

module.exports = {
  expo: {
    name: isPreview ? "재난통역사 (오프라인용)" : "재난통역사",
    slug: "disaster-interpreter",
    version: "0.1.0",
    orientation: "portrait",
    userInterfaceStyle: "light",
    ios: { supportsTablet: true },
    android: {
      package: isPreview ? "com.disasterinterpreter.app.preview" : "com.disasterinterpreter.app",
      // google-services.json은 "com.disasterinterpreter.app" 패키지로 등록되어 있어서,
      // preview 빌드(패키지 이름이 다름)에는 적용하지 않습니다 — 안 그러면 빌드가 실패합니다.
      // (preview는 오프라인 데모용이라 어차피 푸시 알림이 필요 없습니다.)
      ...(!isPreview && hasGoogleServicesFile ? { googleServicesFile: "./google-services.json" } : {}),
    },
    plugins: [
      [
        "expo-speech-recognition",
        {
          microphonePermission: "재난문자에 대해 음성으로 질문하려면 마이크 접근이 필요합니다.",
          speechRecognitionPermission: "음성 질문을 텍스트로 바꾸기 위해 음성 인식 권한이 필요합니다.",
        },
      ],
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission:
            "근처 하천·대피소·무더위쉼터를 안내하기 위해 위치 정보가 필요합니다. 위치는 기기 안에서만 계산되며 서버로 전송되지 않습니다.",
        },
      ],
      "expo-notifications",
    ],
    extra: {
      eas: {
        projectId: "5f2b6dc2-def1-410c-ab42-ce9543c1b0ac",
      },
    },
  },
};
