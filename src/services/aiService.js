// TODO(로컬 생성모델 연동): 지금은 데모/재현성을 위해 규칙 기반 baseline으로 구현되어 있습니다.
// 실제 생성형 AI(로컬 파인튜닝 한국어 모델)로 교체할 때도 아래 함수들의 시그니처(입출력 shape)는
// 그대로 유지하면 화면 쪽 코드를 건드릴 필요가 없습니다.
//
// 원문(rawText)은 실제로도 항상 한국어로 발송되므로 번역하지 않습니다.
// 번역되는 건 "AI가 재구성한 설명"(plainText/actionSteps)과 되물어보기 답변입니다 —
// 이는 한국어가 서툰 외국인 주민에게도 재난 정보를 전달한다는 공공편익 포인트와도 연결됩니다.

import { LOCAL_MODEL_URL, MODEL_NAME, LOCAL_MODEL_TIMEOUT_MS } from "../config/localModel";

const ACTION_HINTS = {
  산사태: {
    ko: ["집 밖으로 나가 안전한 곳으로 대피하세요", "가까운 대피소 위치를 확인하세요"],
    en: ["Leave the building and move to a safe area", "Check the location of the nearest shelter"],
  },
  호우: {
    ko: ["하천, 지하차도, 저지대에 가까이 가지 마세요", "외출을 줄이고 실내에 머무르세요"],
    en: ["Stay away from rivers, underpasses, and low areas", "Avoid going out and stay indoors"],
  },
  폭염: {
    ko: ["한낮에는 바깥일을 피하세요", "물을 자주 마시고 시원한 곳에 머무르세요"],
    en: ["Avoid outdoor work during midday", "Drink water often and stay in a cool place"],
  },
  실종: {
    ko: ["설명과 일치하는 사람을 보면 112에 신고해주세요", "주변 사람들에게도 알려주세요"],
    en: ["If you see someone matching the description, call 112", "Please let people around you know too"],
  },
  안전안내: {
    ko: ["안내된 기간과 장소를 확인해주세요", "필요하면 우회하거나 대체 방법을 이용하세요"],
    en: ["Please check the announced period and location", "Use an alternate route or option if needed"],
  },
};
const DEFAULT_HINTS = { ko: ["안내에 따라 안전한 곳으로 이동하세요"], en: ["Follow instructions and move to a safe place"] };

const DISASTER_TYPE_EN = { 산사태: "Landslide", 호우: "Heavy rain", 폭염: "Heat wave", 실종: "Missing person", 안전안내: "Safety notice" };
const SEVERITY_EN = { 경계: "Warning", 주의: "Caution", 경보: "Alert", 안내: "Notice", 긴급: "Urgent" };

// 위치 기반 시설 안내 문구 (TTAK.KO-12.0414 — 위치정보는 이 함수 밖에서 이미 로컬 계산 완료된 상태로 들어옴)
function singleFacilityHint(facility, language) {
  const en = language === "en";
  const km = facility.distanceKm != null ? facility.distanceKm.toFixed(1) : null;
  switch (facility.type) {
    case "river":
      return en
        ? ` Stay away from ${facility.name}${km ? ` (${km}km away)` : ""}.`
        : ` 특히 ${facility.name}${km ? `(${km}km)` : ""} 근처는 가지 마세요.`;
    case "shelter":
      return en
        ? ` If needed, evacuate to ${facility.name}${km ? ` (${km}km away)` : ""}.`
        : ` 위험하면 ${facility.name}${km ? `(${km}km)` : ""}로 대피하세요.`;
    case "riskZone":
      return en
        ? ` Your area is near a designated landslide risk zone (${facility.name}) — stay alert.`
        : ` 이 지역 근처에 지정된 산사태 위험지구(${facility.name})가 있으니 각별히 주의하세요.`;
    case "coolingCenter":
      return en
        ? ` If you have no A/C, use ${facility.name}${km ? ` (${km}km away)` : ""}.`
        : ` 냉방이 없다면 ${facility.name}${km ? `(${km}km)` : ""}를 이용하세요.`;
    case "hospital":
      return en
        ? ` If you feel unwell (heatstroke symptoms), ${facility.name}${km ? ` (${km}km away)` : ""} can help.`
        : ` 몸이 안 좋으면(열사병 증상) ${facility.name}${km ? `(${km}km)` : ""}로 가세요.`;
    default:
      return "";
  }
}

function facilityHint(facilities, language) {
  if (!facilities || facilities.length === 0) return "";
  return facilities.map((f) => singleFacilityHint(f, language)).join("");
}

/**
 * 재난 유형/심각도 라벨을 언어에 맞게 반환합니다. (목록·배지 등에서 공용으로 사용)
 */
export function localizeAlertLabels(alert, language = "ko") {
  if (language === "en") {
    return {
      disasterLabel: DISASTER_TYPE_EN[alert.disasterType] || alert.disasterType,
      severityLabel: SEVERITY_EN[alert.severity] || alert.severity,
    };
  }
  return { disasterLabel: alert.disasterType, severityLabel: alert.severity };
}

/**
 * 재난문자 원문을 쉬운말 + 행동요령으로 변환합니다. (언어 설정에 따라 결과 언어가 바뀝니다)
 * @param {{rawText: string, disasterType: string, region: string, severity: string}} alert
 * @param {"ko"|"en"} language
 * @returns {{plainText: string, actionSteps: string[], disasterLabel: string, severityLabel: string}}
 */
export function convertToPlainLanguage(alert, language = "ko", facilities = []) {
  const en = language === "en";
  const hints = ACTION_HINTS[alert.disasterType] || DEFAULT_HINTS;
  const steps = en ? hints.en : hints.ko;
  const { disasterLabel, severityLabel } = localizeAlertLabels(alert, language);

  const plainText =
    (en
      ? `${disasterLabel} risk near ${alert.region} (${severityLabel} level). ${steps[0]}`
      : `${alert.region}에 ${disasterLabel} 위험이 있어요(${severityLabel} 단계). ${steps[0]}`) +
    facilityHint(facilities, language);

  return { plainText, actionSteps: steps, disasterLabel, severityLabel };
}

/**
 * 사용자의 되물어보기 질문에 원문 재난문자 맥락 안에서 답합니다.
 * 음성 입력은 화면(DetailScreen)에서 STT로 텍스트화한 뒤 이 함수로 전달됩니다.
 * @param {string} question - STT 결과 또는 채팅 입력 텍스트
 * @param {{rawText: string, disasterType: string, region: string, severity: string}} alert
 * @param {"ko"|"en"} language
 * @returns {string} 답변 텍스트 (화면에서 TTS로도 함께 재생)
 */
export function answerFollowUp(question, alert, language = "ko") {
  const q = question.replace(/\s/g, "");
  const en = language === "en";
  const { actionSteps } = convertToPlainLanguage(alert, language);
  const { severityLabel } = localizeAlertLabels(alert, language);

  if (q.includes("뭐해") || q.includes("어떻게") || q.includes("해야") || /what should i do/i.test(question)) {
    return actionSteps.join(". ") + ".";
  }
  if (q.includes("어디") || q.includes("동네") || q.includes("지역") || /where/i.test(question)) {
    return en ? `This alert is for ${alert.region}.` : `${alert.region} 지역에 발령된 문자예요.`;
  }
  if (q.includes("위험") || q.includes("심각") || /danger|serious/i.test(question)) {
    return en
      ? `Severity level: ${severityLabel}. It's safer to act early.`
      : `${severityLabel} 단계입니다. 안내에 따라 미리 움직이는 게 안전해요.`;
  }
  if (q.includes("언제") || q.includes("시간") || /when/i.test(question)) {
    return en
      ? `This alert was issued just now — act as soon as you can.`
      : `방금 발령된 문자예요. 가능한 한 빨리 움직이는 게 좋아요.`;
  }
  if (q.includes("괜찮") || q.includes("안전") || /safe|okay/i.test(question)) {
    return en
      ? `Follow the steps above and you'll be safer. ${actionSteps[0]}`
      : `안내대로 하시면 안전해질 수 있어요. ${actionSteps[0]}`;
  }
  // 위 패턴에 안 걸리는 질문은 아래 로컬 생성모델(Ollama) 연동이 실제 답변을 생성합니다.
  // 이 문장은 모델 서버가 꺼져 있을 때만 쓰이는 최종 fallback입니다.
  return en
    ? "Feel free to ask again, e.g. 'What should I do now?'"
    : "이 문자에 대해 다시 한번 편하게 물어봐 주세요. 예: '나 지금 뭐 해야 해?'";
}

// ── 로컬 생성모델(Ollama) 연동 ───────────────────────────────────────────
// 아래 두 함수는 규칙 기반 함수를 "즉시 fallback"으로 먼저 계산해두고,
// 로컬 모델 서버 호출이 성공하면 그 결과로 덮어씁니다. 서버가 꺼져 있거나
// 응답이 늦어도(LOCAL_MODEL_TIMEOUT_MS 초과) 화면은 항상 정상 응답을 받습니다.

async function callLocalModel(prompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOCAL_MODEL_TIMEOUT_MS);
  try {
    const res = await fetch(LOCAL_MODEL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          {
            role: "system",
            content:
              "당신은 한국어로만 답하는 도우미입니다. 어떤 경우에도 중국어나 영어 단어를 섞어 쓰지 마세요. " +
              "오직 자연스러운 표준 한국어 문장으로만 답하세요. 사용자가 영어로 답해달라고 명시적으로 요청한 경우에만 영어로 답하세요.",
          },
          { role: "user", content: prompt },
        ],
        stream: false,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`local model http ${res.status}`);
    const data = await res.json();
    return (data.message?.content || "").trim();
  } finally {
    clearTimeout(timer);
  }
}

function buildConvertPrompt(alert, language, facilities) {
  const langLine = language === "en" ? "Respond in English, 1-2 short sentences." : "한국어로만, 중국어나 영어 단어 섞지 말고, 1~2문장으로 짧게 답하세요.";
  const facilityLine =
    facilities && facilities.length > 0
      ? `\n사용자와 가장 가까운 관련 시설: ${facilities.map((f) => f.name).join(", ")}. 이 이름들을 자연스럽게 언급해서 구체적으로 안내해주세요.`
      : "";
  return (
    `다음은 재난문자 원문입니다. 고령자와 어린이도 이해할 수 있도록 행정용어 없이 쉬운 말로 바꿔주세요.\n` +
    `원문: ${alert.rawText}${facilityLine}\n${langLine}`
  );
}

function buildAnswerPrompt(question, alert, language) {
  const langLine = language === "en" ? "Respond in English, 1-2 short sentences." : "한국어로만, 중국어나 영어 단어 섞지 말고, 1~2문장으로 짧게 답하세요.";
  return (
    `사용자가 이런 재난문자를 받았습니다: "${alert.rawText}"\n` +
    `사용자 질문: "${question}"\n` +
    `이 재난문자 내용에 근거해서만 답하고, 모르면 모른다고 하세요. ${langLine}`
  );
}

/**
 * convertToPlainLanguage의 AI 연동 버전. 로컬 모델 응답이 오면 그것으로,
 * 실패/타임아웃이면 규칙 기반 결과(fallback)로 자동 전환됩니다.
 */
// 한국어 응답인데 중국어(한자)가 섞여 나오면 신뢰할 수 없는 응답으로 간주합니다.
// (한국어 한자 사용은 드물고, 있어도 이 앱의 짧은 안내문에는 나올 일이 거의 없음)
function looksBroken(text, language) {
  if (!text) return true;
  if (language === "ko" && /[\u4e00-\u9fff]/.test(text)) return true;
  return false;
}

export async function convertToPlainLanguageAI(alert, language = "ko", facilities = []) {
  const fallback = convertToPlainLanguage(alert, language, facilities);
  try {
    const text = await callLocalModel(buildConvertPrompt(alert, language, facilities));
    if (looksBroken(text, language)) return { ...fallback, source: "fallback" };
    return { ...fallback, plainText: text, source: "ai" };
  } catch (e) {
    console.error("[로컬 모델 연결 실패 - convert]", e.message || e); // Metro 터미널에서 확인 가능
    return { ...fallback, source: "fallback" }; // 서버 꺼짐/타임아웃 등 — 규칙 기반으로 조용히 전환
  }
}

/**
 * answerFollowUp의 AI 연동 버전. 동일하게 실패 시 규칙 기반으로 전환됩니다.
 */
export async function answerFollowUpAI(question, alert, language = "ko") {
  const fallback = answerFollowUp(question, alert, language);
  try {
    const text = await callLocalModel(buildAnswerPrompt(question, alert, language));
    if (looksBroken(text, language)) return fallback;
    return text;
  } catch (e) {
    console.error("[로컬 모델 연결 실패 - answer]", e.message || e); // Metro 터미널에서 확인 가능
    return fallback;
  }
}
