# TTA 표준 조항 대조표

이 문서는 「가능한 경우 애플리케이션 및 소스코드에 TTA 표준이 적용된 부분(위치)을 명시할 것」
요건에 따라, 적용한 5개 TTA 표준이 실제로 어느 코드에 반영되었는지 정리한 자료입니다.

기획서(서식3)에는 표준별 반영 내용이 문단으로 요약되어 있고, 이 문서는 그 상세 버전입니다.

정확한 조항(장·절) 번호까지는 TTA 표준 상세 페이지가 로그인 후에만 원문 PDF를 제공해
확인하지 못했습니다 — 확인하지 않은 번호를 임의로 적으면 실제와 다를 수 있어, 아래는
표준 번호·취지·실제 코드 반영 위치까지만 정리했습니다. 정확한 조항이 필요하면 각 항목의
상세링크에서 원문을 직접 확인하실 수 있습니다.

---

## ① TTAK.KO-07.0093/R4 — 시청각 장애 보조 방송 서비스

- 상세링크: https://www.tta.or.kr/tta/ttaSearchView?standardNo=TTAK.KO-07.0093/R4&key=12
- 표준 취지: 방송 콘텐츠에 자막·수어·화면해설을 제공해 시청각장애인의 접근성을 보장
- 코드 반영 위치: `src/screens/DetailScreen.js`
- 반영 내용: 변환된 재난 안내를 화면 텍스트(자막 역할)와 음성(TTS, `Speech.speak`) 동시 출력으로 구성

## ② TTAK.OT-06.0055/R4 — 통합경보시스템을 위한 공통경보프로토콜 프로파일

- 상세링크: https://www.tta.or.kr/tta/ttaSearchView?standardNo=TTAK.OT-06.0055/R4&key=12
- 표준 취지: 재난 경보 메시지의 표준 데이터 구조(재난유형·심각도·대상지역 등 필드) 규정
- 코드 반영 위치: `src/services/disasterApiService.js` (`guessMsgType`, `guessDisasterType`, `guessSeverity` 함수)
- 반영 내용: 실시간 API 응답을 재난유형·심각도·대상지역 필드로 분류·파싱하는 로직

## ③ TTAK.KO-06.0263/R7 — 재난문자 서비스 제공을 위한 요구사항 및 메시지 형식

- 상세링크: https://www.tta.or.kr/tta/ttaSearchView?standardNo=TTAK.KO-06.0263/R7&key=12
- 표준 취지: 재난문자(CBS) 발송 메시지의 형식·구조 요구사항
- 코드 반영 위치: `src/services/disasterApiService.js` (`mapApiItemToAlert` 함수), `src/data/sampleAlerts.js`
- 반영 내용: 실 API 필드(`MSG_CN`, `RCPTN_RGN_NM`, `CRT_DT` 등)를 앱 내부 데이터 형식으로 매핑하는 전처리 로직

## ④ TTAK.KO-08.0057 — 사회적 약자(정보취약계층)를 위한 무인정보 단말기 사용자 인터페이스 접근성 요구사항

- 상세링크: https://www.tta.or.kr/tta/ttaSearchView?standardNo=TTAK.KO-08.0057&key=12
- 표준 취지: 고령자·장애인 등 정보취약계층이 무인단말기를 쉽게 쓰도록 하는 UI 요구사항(글자크기, 음성안내, 조작 단순화 등)
- 코드 반영 위치: `src/context/AccessibilityContext.js`, `src/screens/SettingsScreen.js`, `src/screens/DetailScreen.js`
- 반영 내용: 글자크기·색맹모드·언어 전역 설정, 음성 되물어보기 시 인식 결과를 화면에 표시해 확인하는 인터페이스, 화면 크기 자동 감지(스마트 폴더폰 대응)

## ⑤ TTAK.KO-12.0414 — AI 서비스 개인정보보호 프레임워크

- 상세링크: https://www.tta.or.kr/tta/ttaSearchView?standardNo=TTAK.KO-12.0414&key=12
- 표준 취지: AI 서비스에서 개인정보를 최소 수집하고 안전하게 처리하도록 하는 원칙
- 코드 반영 위치: `src/services/locationService.js`, `src/services/aiService.js`
- 반영 내용: GPS 좌표를 서버로 전송하지 않고 기기 내에서만 최근접 시설 계산, AI 응답 실패 시 로컬 규칙 기반으로 자동 전환
