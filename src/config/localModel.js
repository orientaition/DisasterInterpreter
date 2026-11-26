// Ollama가 떠 있는 PC의 로컬 IP로 바꿔주세요.
// 확인 방법: Windows는 cmd에서 `ipconfig` → "IPv4 주소", Mac은 `ifconfig` → en0의 inet
// 폰과 PC가 같은 와이파이에 있어야 합니다 (npx expo start 할 때와 동일한 조건).
export const LOCAL_MODEL_URL = "http://192.168.75.116:11434/api/chat";

// ollama pull 한 모델 이름과 정확히 일치해야 합니다.
// exaone3.5는 LG AI Research가 만든 한국어·영어 이중언어 모델로, Qwen 계열보다
// 한국어 응답에 중국어가 섞이는 문제가 훨씬 적습니다.
export const MODEL_NAME = "exaone3.5:7.8b";

// 로컬 모델 응답을 이 시간(ms) 안에 못 받으면 규칙 기반 답변으로 자동 전환합니다.
// Ollama는 모델을 처음 메모리에 올릴 때(cold start) 5~15초 정도 걸릴 수 있어
// 넉넉하게 잡았습니다. 한 번 로드된 후에는 OLLAMA_KEEP_ALIVE(기본 5분) 동안
// 메모리에 남아있어서 그 다음 질문부터는 훨씬 빠릅니다.
export const LOCAL_MODEL_TIMEOUT_MS = 25000;
