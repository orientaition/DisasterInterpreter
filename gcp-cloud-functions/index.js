// Cloud Run 함수(2세대)의 "소스" 편집기에 그대로 붙여넣는 코드입니다.
// 화면 템플릿과 같은 방식(functions-framework의 http())을 그대로 따릅니다.
import { http } from "@google-cloud/functions-framework";

http("checkAlerts", async (req, res) => {
  const SERVICE_KEY = process.env.DISASTER_API_SERVICE_KEY;
  const PUSH_TOKEN = process.env.EXPO_PUSH_TOKEN;

  if (!SERVICE_KEY || !PUSH_TOKEN) {
    res.status(200).json({ error: "환경변수가 설정되지 않았습니다." });
    return;
  }

  const API_BASE = "https://www.safetydata.go.kr/V2/api/DSSP-IF-00247";

  // 앱(src/services/disasterApiService.js)과 같은 로직 — 바뀌면 같이 바꿔주세요.
  const MSG_TYPES = { EMERGENCY: "긴급재난문자", SAFETY: "안전안내문자", MISSING: "실종경보문자" };
  const MISSING_PATTERN = /실종|찾습니다|배회/;
  function guessMsgType(msgCn, emrgStepNm) {
    if (MISSING_PATTERN.test(msgCn)) return MSG_TYPES.MISSING;
    if ((emrgStepNm || "").includes("안전안내")) return MSG_TYPES.SAFETY;
    return MSG_TYPES.EMERGENCY;
  }

  try {
    const countUrl = `${API_BASE}?serviceKey=${SERVICE_KEY}&pageNo=1&numOfRows=1&returnType=json`;
    const countRes = await fetch(countUrl);
    if (!countRes.ok) {
      res.status(200).json({ error: `count 호출 실패: ${countRes.status}` });
      return;
    }
    const countData = await countRes.json();
    const totalCount = countData.totalCount ?? 0;
    if (!totalCount) {
      res.status(200).json({ error: "totalCount 확인 실패" });
      return;
    }

    const numOfRows = 300;
    const lastPage = Math.max(1, Math.ceil(totalCount / numOfRows));
    const url = `${API_BASE}?serviceKey=${SERVICE_KEY}&pageNo=${lastPage}&numOfRows=${numOfRows}&returnType=json`;
    const listRes = await fetch(url);
    if (!listRes.ok) {
      res.status(200).json({ error: `목록 호출 실패: ${listRes.status}` });
      return;
    }
    const data = await listRes.json();
    const items = data.body ?? [];

    const WINDOW_MS = 8 * 60 * 1000;
    const now = Date.now();
    const freshEmergency = items.filter((item) => {
      if (guessMsgType(item.MSG_CN || "", item.EMRG_STEP_NM || "") !== MSG_TYPES.EMERGENCY) return false;
      const t = new Date((item.CRT_DT || "").replace(/\//g, "-")).getTime();
      if (Number.isNaN(t)) return false;
      return now - t <= WINDOW_MS;
    });

    let notified = 0;
    for (const item of freshEmergency) {
      const region = (item.RCPTN_RGN_NM || "").trim();
      const body = (item.MSG_CN || "").slice(0, 180);
      const pushRes = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          to: PUSH_TOKEN,
          title: `🚨 긴급재난문자 (${region || "지역 미상"})`,
          body,
          sound: "default",
          priority: "high",
        }),
      });
      if (pushRes.ok) notified++;
    }

    res.status(200).json({ checked: items.length, freshEmergency: freshEmergency.length, notified });
  } catch (e) {
    res.status(200).json({ error: String(e) });
  }
});
