# 재난통역사 (Disaster Interpreter)

2026 ICT 표준 챌린지 공모전 출품작입니다. 재난문자(긴급재난문자/안전안내문자/실종경보문자)를
시청각장애인·고령자·어린이·다문화가정 등 정보취약계층도 이해할 수 있도록 로컬 AI가 쉬운말과
음성으로 재구성하고, 위치 기반으로 가장 가까운 대피소·하천·쉼터까지 안내합니다.

적용 표준: TTAK.KO-07.0093/R4, TTAK.OT-06.0055/R4, TTAK.KO-06.0263/R7, TTAK.KO-08.0057,
TTAK.KO-12.0414 — 상세 반영 위치는 이 문서 맨 아래 표와 [STANDARDS.md](./STANDARDS.md) 참고.

생성형 AI를 기획·코드·UI·데이터 단계에서 어떻게 활용했고 그 결과를 어떻게 검증했는지는
[AI_USAGE.md](./AI_USAGE.md)에 정리되어 있습니다.

---

## 재현 방법 (심사자용 — 이 순서대로 하면 됩니다)

**필요한 것**: Node.js, 무료 Expo(EAS) 계정. 그 외 외부 서비스(공공데이터 API 키, 로컬 AI 서버)는
**전부 선택 사항**입니다 — 없어도 앱은 자동으로 대체 로직(샘플 데이터, 규칙 기반 문장)으로
정상 동작하도록 만들어 두었습니다.

```bash
npm install
npm install -g eas-cli
eas login                                          # 무료 가입 가능
eas build --profile development --platform android
```
마지막 명령은 클라우드에서 10~30분 정도 걸립니다(무료 등급 대기열 상황에 따라 달라질 수 있음).
끝나면 터미널에 뜨는 QR코드/링크로 APK를 안드로이드 기기에 설치하세요 — 이 앱은
`expo-speech-recognition`(음성인식) 등 네이티브 모듈을 포함하고 있어 순정 Expo Go로는
실행되지 않고, 이렇게 만든 전용 개발 빌드로만 실행됩니다.

설치 후, 코드를 계속 실행하려면:
```bash
npx expo start --dev-client
```
떠 있는 QR코드를 방금 설치한 앱으로 스캔하면 앱이 열립니다. 이후 JS 코드 변경은 재빌드 없이
바로 반영됩니다(네이티브 모듈을 새로 추가하는 경우에만 `eas build`를 다시 돌리면 됩니다).

**iOS**: `--platform ios`로 동일하게 진행할 수 있으나 Apple 개발자 계정이 있어야 실기기 설치가
가능합니다. (`app.config.js`에 iOS 관련 설정은 최소한으로만 되어 있습니다.)

### 외부 서비스는 전부 선택 사항입니다

| 외부 서비스 | 없을 때 동작 | 있으면 |
|---|---|---|
| data.go.kr 재난문자 API 키 | 내장 샘플 재난문자 5건으로 자동 대체 | 실시간 실제 데이터 수신 |
| 로컬 AI(Ollama) 서버 | 규칙 기반 baseline 문장으로 자동 대체 | 더 자연스러운 문장 생성 |
| 위치 권한 | 재난문자에 적힌 지역명 기준으로 안내 | GPS 기반 최근접 시설 안내 |

각각 켜는 방법은 아래 해당 절을 참고하세요.

---

## 폴더 구조

```
App.js                        # 네비게이션 진입점
app.config.js                 # 동적 앱 설정 (preview 빌드는 앱 이름/패키지가 자동으로 달라짐)
eas.json                      # EAS 빌드 프로필 (development/preview/production)
STANDARDS.md                  # TTA 표준 조항 대조표
src/context/AccessibilityContext.js  # 글자크기/알림방식/색맹모드/언어 전역 상태 + i18n (TTAK.KO-08.0057)
src/i18n/strings.js           # 한국어/영어 화면 텍스트
src/data/sampleAlerts.js      # 데모용 재난문자 샘플 (행정안전부_긴급재난문자 API 스펙 참고)
src/data/nearbyFacilities.js  # 전국 258개 시군구 시설 데이터 (실제 공공데이터 처리 결과)
src/services/aiService.js     # 쉬운말 변환(언어별) + 되물어보기 응답 로직
src/services/disasterApiService.js  # 실시간 재난문자 API 연동 (키 없으면 샘플로 자동 대체)
src/services/locationService.js     # GPS 기반 최근접 시설 계산 (기기 내 계산, 서버 전송 없음)
src/screens/HomeScreen.js     # 재난문자 목록
src/screens/DetailScreen.js   # 변환 결과 + 원문 토글 + TTS + 되물어보기(음성인식/채팅)
src/screens/SettingsScreen.js # 접근성 설정 화면
gcp-cloud-functions/          # 선택적 확장(백그라운드 푸시) 서버 코드 — 재현 대상 아님, 참고용
```

## 핵심 기능

- 실시간 재난문자 수신 + 종류별(긴급/안전안내/실종경보) 및 지역 필터링
- 로컬 AI가 쉬운말/음성으로 재구성, 실패 시 규칙 기반으로 자동 전환
- 음성(STT)·채팅으로 되물어보기 — 인식 결과를 화면에 먼저 표시해 오인식 확인 가능
- 위치 기반 최근접 시설(하천/대피소/무더위쉼터/응급의료기관) 안내 + 지도 앱 연결 + 공유
- 글자크기/색맹모드/언어/알림방식 등 접근성 설정, 화면 크기 자동 감지(폴더폰 대응)
- 긴급재난문자 자동 열기(포그라운드에서 탭 없이 바로 표시)

홈 화면 오른쪽 위 **🧪 아이콘**은 심사·시연용 테스트 버튼입니다. 실제 긴급재난문자가 발생하는
빈도가 낮아, 자동 열기·알림 기능을 실제 데이터 없이도 바로 확인할 수 있도록 새 긴급재난문자
도착을 시뮬레이션합니다(생성되는 문자에는 "[데모]"라고 명시되어 실제 데이터와 구분됩니다).
자동 열기·알림 로직 자체는 실제 재난문자를 받았을 때와 완전히 동일한 코드 경로를 탑니다
(`HomeScreen.js`의 `simulateNewEmergencyAlert` 함수).

## 실시간 무더위쉼터 연동 (선택)

행정안전부_무더위쉼터 실시간 API(safetydata.go.kr, DSSP-IF-10942)를 좌표 범위(bounding box)로
조회하도록 연동했습니다. 지역명이 아니라 좌표로 찾기 때문에, 행정구역 개편으로 지역명이
바뀌어도(예: "인천광역시 제물포구" 같은 신설 구역) 영향을 받지 않습니다.

1. https://www.safetydata.go.kr 에서 "행정안전부_무더위쉼터" API 활용 신청
2. 발급받은 키를 `src/config/disasterApi.js`의 `COOLING_CENTER_API_SERVICE_KEY`에 입력
3. 키가 비어 있으면 자동으로 `nearbyFacilities.js`의 정적 데이터(231개 지역)를 사용합니다

## 로컬 생성모델 연동 (Ollama, 선택)

`src/services/aiService.js`의 `convertToPlainLanguageAI` / `answerFollowUpAI`가 로컬 모델을 호출합니다.
서버가 꺼져 있거나 응답이 없으면 자동으로 규칙 기반 baseline으로 전환되므로, Ollama 없이도 앱은 정상 동작합니다.

1. PC에 [Ollama](https://ollama.com) 설치
2. `ollama pull exaone3.5:7.8b` (한국어 특화 모델, 8GB VRAM 기준 4비트 양자화로 동작. Qwen 계열은
   한국어 응답에 중국어가 섞이는 문제가 있어 이 모델로 교체했습니다.)
3. `src/config/localModel.js`에서 `LOCAL_MODEL_URL`을 본인 PC의 로컬 IP로 수정
   (Windows: `ipconfig`의 IPv4 주소 / 폰과 PC가 같은 와이파이여야 함, Ollama는 기본적으로
   `127.0.0.1`에만 응답하므로 `OLLAMA_HOST=0.0.0.0` 환경변수를 설정하고 실행해야 함)
4. `ollama serve`로 서버 실행 (기본 포트 11434)

## 실시간 재난문자 연동 (선택)

행정안전부_긴급재난문자 API(safetydata.go.kr) 연동이 완료되어 있고, 실제 응답으로 필드명까지
검증했습니다. 최신 데이터는 `pageNo=1`이 아니라 **전체 건수 기준 마지막 페이지**를 계산해서
요청해야 최근 데이터가 나옵니다(코드에 이미 반영됨).

1. https://www.data.go.kr/data/15134001/openapi.do 에서 활용 신청 (보통 즉시~1일 내 승인)
2. 발급받은 키를 `src/config/disasterApi.js`의 `DISASTER_API_SERVICE_KEY`에 입력
3. 키가 비어 있으면 자동으로 내장 샘플 데이터를 사용합니다 (재현성 대응, 정상 동작)

## 위치 기반 맞춤 시설 안내

호우/산사태/폭염 문자를 열면, 위치 권한을 요청해서 근처 하천/대피소/무더위쉼터 중 가장 가까운
곳을 찾아 안내에 자연스럽게 포함시킵니다. 거리 계산은 전부 폰 안에서(on-device) 이루어지며
위치 좌표는 어떤 서버로도 전송되지 않습니다 (TTAK.KO-12.0414 반영 지점).

**호우→하천, 산사태→대피소+위험지구, 폭염→무더위쉼터+응급의료기관**으로 매핑되어 있습니다.
위치 권한을 거부하면 GPS 대신 재난문자에 적힌 지역명 기준으로 안내하고, 그마저 없으면
시설 안내 없이 기존처럼 동작합니다.

시설명을 탭하면 카카오맵/네이버지도/티맵 중 선택해 길찾기로 연결되고, "공유하기"로
카카오톡·문자 등에 안내 내용(쉬운말 설명 + 지도 웹링크)을 보낼 수 있습니다.

시설 데이터는 `src/data/nearbyFacilities.js`에 전국 258개 시군구가 실제 공공데이터 기준으로
반영되어 있습니다 (아래 공공데이터를 직접 다운로드해 처리한 결과). 좌표가 없는 데이터셋(응급의료
기관, 민간참여 무더위쉼터 등)은 같은 지역 대피소 좌표로 근사했습니다 — 정확한 지번 좌표는
아닐 수 있으나 "그 지역"이라는 사실 자체는 실제 데이터 기준입니다.
- 하천: 전국하천표준데이터 (data.go.kr/data/15139206) — 2,558건 중 지역 매칭된 53개 지역
- 대피소: 행정안전부_민방위대피시설 (file.localdata.go.kr/file/civil_defense_shelter_info/info) — 256개 지역 커버
- 무더위쉼터: 행정안전부_무더위쉼터 (safetydata.go.kr/disaster-data/view?dataSn=1338) +
  민간참여 무더위·한파 쉼터 목록 (data.go.kr) — 231개 지역
- 응급의료기관: 국립중앙의료원_공공의료기관 현황 (data.go.kr/data/15027216) — 120개 지역 (공공의료기관이 없는 지역은 제외)
- 산사태 위험지구: 국토교통부 국토지리정보원_자연재해위험지구 (data.go.kr/data/15123134) — 40개 지역

일부 지역·유형은 원본 데이터 자체에 없어 비어 있을 수 있습니다(예: 등록된 지방하천이 없는
지역) — `getFacilitiesForAlert()`가 없는 항목은 자동으로 걸러내므로 앱은 항상 정상 동작합니다.

## 백그라운드(앱 꺼진 상태) 푸시 알림 — 선택적 확장 기능

> **⚠️ 공모전 재현성 참고사항**: 이 기능은 `gcp-cloud-functions/`에 있는 별도 서버(개인 GCP
> 계정에 배포)가 있어야 동작합니다. 앱 본체(`src/`)는 이 서버 없이도 완전히 정상 작동하며
> (긴급재난문자는 앱이 켜져 있을 때 자동으로 열리고 소리/진동 알림이 갑니다), 공모전
> 심사·데모의 핵심 증빙은 이 부분(순수 클라이언트 로직)으로 충분합니다. 아래 서버 설정은
> "완전히 꺼진 상태"까지 확장하고 싶을 때만 참고하는 선택 사항이며, 재현 대상이 아닙니다.

앱 쪽 설정은 이미 `package.json`에 포함되어 있습니다(`expo-notifications`). `google-services.json`은
개인 Firebase 프로젝트 키가 담겨 있어 이 제출용 소스코드에는 포함하지 않았습니다 — 파일이 없어도
`app.config.js`가 자동으로 감지해 빌드는 정상적으로 되며, 이 경우 푸시 알림 기능만 비활성화되고
나머지 핵심 기능은 전부 그대로 동작합니다. 서버 쪽 준비는
`gcp-cloud-functions/README.md`를 참고하세요 (Google Cloud Functions를 서울 리전에 배포하고
Cloud Scheduler로 5분마다 실행하도록 예약, Firebase 프로젝트 연동 필요).

## 다음 개발 단계

1. **정확도 개선** — 재난문자-쉬운말 짝 데이터로 가볍게 파인튜닝하거나 few-shot 예시를
   프롬프트에 추가하면 품질이 더 안정적입니다.
2. **시설 데이터 좌표 정확도 개선** — 응급의료기관·민간참여 무더위쉼터처럼 원본에 좌표가 없어
   같은 지역 대피소 좌표로 근사한 항목들을, 실제 지번 좌표로 지오코딩하면 더 정확해집니다.
3. **하천/위험지구 데이터 커버리지 확대** — 현재 원본 공공데이터 자체에 없는 지역(하천 53개,
   위험지구 40개 지역만 커버)은 추가 데이터 소스를 찾아 보완할 수 있습니다.

## 표준 반영 위치 요약

더 상세한 조항 단위 대조는 [STANDARDS.md](./STANDARDS.md)를 참고하세요.

| 표준 | 파일/위치 |
|---|---|
| TTAK.KO-07.0093/R4 (시청각장애 보조방송) | `DetailScreen.js` 자막형 텍스트 + TTS 동시 출력 |
| TTAK.OT-06.0055/R4 (공통경보프로토콜) | `disasterApiService.js` 재난유형/심각도/지역 필드 분류 로직 |
| TTAK.KO-06.0263/R7 (재난문자 메시지형식) | `disasterApiService.js` 원문 파싱 로직, `sampleAlerts.js` 데이터 구조 |
| TTAK.KO-08.0057 (정보취약계층 UI 접근성) | `AccessibilityContext.js`, `SettingsScreen.js`, 되물어보기 음성+시각 이중화(`DetailScreen.js`) |
| TTAK.KO-12.0414 (AI 서비스 개인정보보호) | `locationService.js` 기기 내 위치 계산, `aiService.js` 로컬 우선 처리+자동 fallback |
