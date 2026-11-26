import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ScrollView, Alert } from "react-native";
import * as Speech from "expo-speech";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { useAccessibility } from "../context/AccessibilityContext";
import { useDeviceProfile } from "../hooks/useDeviceProfile";
import { convertToPlainLanguage, convertToPlainLanguageAI, answerFollowUpAI } from "../services/aiService";
import { requestLocationPermission, getCurrentLocation, withDistance } from "../services/locationService";
import { DISASTER_FACILITY_MAP, getFacilitiesForAlert } from "../data/nearbyFacilities";
import { openMapApp } from "../utils/mapLinks";
import { shareFacilityRoute } from "../utils/shareService";
import { fetchLiveCoolingCenter } from "../services/coolingCenterApiService";
import MapPickerModal from "../components/MapPickerModal";

export default function DetailScreen({ route, navigation }) {
  const { alert } = route.params;
  const { fontSize, palette, language, t } = useAccessibility();
  const device = useDeviceProfile();
  const [showRaw, setShowRaw] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [conversation, setConversation] = useState([]); // {question, answer}
  const [listening, setListening] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: t.detailTitle });
  }, [navigation, t]);

  // 화면 진입 즉시 규칙 기반 결과를 먼저 보여주고, 로컬 모델 응답이 오면 그걸로 교체합니다.
  // (모델 서버가 꺼져 있어도 화면은 항상 즉시 뭔가를 보여줍니다.)
  const [converted, setConverted] = useState(() => convertToPlainLanguage(alert, language));
  const [aiLoading, setAiLoading] = useState(false);
  const [facilities, setFacilities] = useState([]); // 위치 기반 가장 가까운 시설들 (빈 배열 = 안내 없음, 앱은 정상 동작)
  const [mapPickerFacility, setMapPickerFacility] = useState(null); // 지도 앱 선택 시트에 띄울 시설

  // 위치 권한 요청 및 시설 매칭 — 전부 폰 안에서 계산되며 위치정보를 서버로 보내지 않습니다.
  // 시설은 항상 "이 재난문자의 지역" 기준으로 정해지고(getFacilitiesForAlert), GPS는
  // 그 시설까지의 실제 거리를 참고용으로 붙이는 데만 씁니다.
  useEffect(() => {
    const facilityTypes = DISASTER_FACILITY_MAP[alert.disasterType];
    if (!facilityTypes) return; // 이 재난유형은 위치기반 안내 대상이 아님
    let cancelled = false;
    const base = getFacilitiesForAlert(alert);
    setFacilities(base); // 거리 계산 전에도 시설명은 즉시 표시

    // 무더위쉼터는 실시간 API가 있으면 그걸로 교체합니다 (좌표 범위 조회라 지역명 개편 영향 없음).
    // 키가 없거나 실패하면 조용히 정적 데이터(base) 그대로 유지됩니다.
    const staticCooling = base.find((f) => f.type === "coolingCenter");
    if (staticCooling) {
      fetchLiveCoolingCenter(staticCooling.lat, staticCooling.lon).then((live) => {
        if (cancelled || !live) return;
        setFacilities((prev) => prev.map((f) => (f.type === "coolingCenter" ? { type: "coolingCenter", ...live } : f)));
      });
    }

    (async () => {
      const granted = await requestLocationPermission();
      if (!granted) return; // 거리 없이 base 그대로 유지
      try {
        const loc = await getCurrentLocation();
        if (!cancelled) setFacilities((prev) => withDistance(prev, loc));
      } catch (e) {
        console.error("[위치 조회 실패]", e.message || e); // 실패해도 base는 이미 표시된 상태 유지
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [alert]);

  useEffect(() => {
    setConverted(convertToPlainLanguage(alert, language, facilities)); // 즉시 baseline
    setAiLoading(true);
    let cancelled = false;
    convertToPlainLanguageAI(alert, language, facilities).then((result) => {
      if (!cancelled) {
        setConverted(result);
        setAiLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [alert, language, facilities]);

  // --- 음성 인식(STT) 이벤트 ---
  // 인식된 문장은 화면(채팅 입력창)에 먼저 보여주고, 사용자가 확인 후 직접 "전송"을 눌러야
  // 실제 질문으로 넘어갑니다 — 오인식으로 엉뚱한 질문이 그대로 전송되는 걸 막기 위함입니다.
  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (event) => {
    const text = event.results?.[0]?.transcript;
    if (text) setChatInput(text);
  });
  useSpeechRecognitionEvent("error", (event) => {
    setListening(false);
    if (event.error === "not-allowed") {
      Alert.alert(t.voiceTitle, t.micDenied);
    }
  });

  function speak(text) {
    Speech.speak(text, { language: language === "ko" ? "ko-KR" : "en-US" });
  }

  async function handleAsk(question) {
    if (!question.trim()) return;
    setChatInput("");
    const placeholderIndex = conversation.length;
    setConversation((prev) => [...prev, { question, answer: null }]); // null = 로딩 중 표시
    const answer = await answerFollowUpAI(question, alert, language);
    setConversation((prev) => {
      const next = [...prev];
      next[placeholderIndex] = { question, answer };
      return next;
    });
    speak(answer);
  }

  async function handleVoiceAsk() {
    const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!result.granted) {
      Alert.alert(t.voiceTitle, t.micDenied);
      return;
    }
    ExpoSpeechRecognitionModule.start({
      lang: language === "ko" ? "ko-KR" : "en-US",
      interimResults: true,
      continuous: false,
    });
  }

  return (
    <>
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={[styles.container, { padding: device.spacing + 4 }]}>
      <Text style={[styles.badge, { backgroundColor: palette.danger, fontSize: fontSize - 2 }]}>
        {converted.disasterLabel} · {converted.severityLabel}
      </Text>

      {facilities.length > 0 && (
        <View style={{ marginBottom: 6 }}>
          {facilities.map((f) => (
            <TouchableOpacity key={f.type} onPress={() => setMapPickerFacility(f)}>
              <Text style={[styles.aiHint, { fontSize: fontSize - 4, color: palette.accent, marginBottom: 0, textDecorationLine: "underline" }]}>
                📍 {f.name}{f.distanceKm != null ? ` (${f.distanceKm.toFixed(1)}km)` : ""} · {t.openInMaps}
              </Text>
            </TouchableOpacity>
          ))}
          {facilities.some((f) => f.distanceKm != null && f.distanceKm > 20) && (
            <Text style={[styles.aiHint, { fontSize: fontSize - 5, color: palette.text }]}>{t.demoCoverageNote}</Text>
          )}
        </View>
      )}

      {aiLoading && (
        <Text style={[styles.aiHint, { fontSize: fontSize - 4, color: palette.text }]}>{t.aiRefining}</Text>
      )}

      <Text style={[styles.plainText, { fontSize: fontSize + 4, color: palette.text }]}>{converted.plainText}</Text>

      <View style={{ marginTop: 8 }}>
        {converted.actionSteps.map((s, i) => (
          <Text key={i} style={[styles.step, { fontSize, color: palette.text }]}>
            ✓ {s}
          </Text>
        ))}
      </View>

      <TouchableOpacity onPress={() => speak(converted.plainText)} style={[styles.ttsBtn, { backgroundColor: palette.accent, minHeight: device.minTouchTarget }]}>
        <Text style={{ fontSize, color: "#fff" }}>{t.listenAgain}</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setShowRaw((v) => !v)} style={{ marginTop: 16 }}>
        <Text style={{ fontSize: fontSize - 2, color: palette.text, textDecorationLine: "underline" }}>
          {showRaw ? t.hideRaw : t.showRaw}
        </Text>
      </TouchableOpacity>
      {showRaw && (
        <Text style={[styles.raw, { fontSize: fontSize - 2, color: palette.text }]}>{alert.rawText}</Text>
      )}

      <View style={styles.divider} />

      <Text style={[styles.sectionTitle, { fontSize, color: palette.text }]}>{t.askSection}</Text>

      {conversation.map((turn, i) => (
        <View key={i} style={{ marginBottom: 10 }}>
          <Text style={[styles.qText, { fontSize: fontSize - 2 }]}>Q. {turn.question}</Text>
          <Text style={[styles.aText, { fontSize, color: palette.text, fontStyle: turn.answer === null ? "italic" : "normal" }]}>
            {turn.answer === null ? t.thinking : turn.answer}
          </Text>
        </View>
      ))}

      {/* 빠른 질문 칩 — 타이핑이 어려운 사용자를 위해 자주 묻는 질문을 바로 탭할 수 있게 함 */}
      <View style={styles.chipRow}>
        {t.quickQuestions.map((q) => (
          <TouchableOpacity key={q} style={[styles.chip, { borderColor: palette.accent }]} onPress={() => handleAsk(q)}>
            <Text style={{ fontSize: fontSize - 3, color: palette.accent }}>{q}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        onPress={listening ? () => ExpoSpeechRecognitionModule.stop() : handleVoiceAsk}
        style={[styles.voiceBtn, { backgroundColor: listening ? palette.warning : palette.safe, minHeight: device.minTouchTarget }]}
      >
        <Text style={{ fontSize, color: "#fff" }}>{listening ? t.listening : t.askByVoice}</Text>
      </TouchableOpacity>
      {chatInput !== "" && !listening && (
        <Text style={[styles.heardHint, { fontSize: fontSize - 3, color: palette.text }]}>{t.heardYou}</Text>
      )}

      <View style={[styles.chatRow, { minHeight: device.minTouchTarget }]}>
        <TextInput
          value={chatInput}
          onChangeText={setChatInput}
          placeholder={t.askPlaceholder}
          style={[styles.chatInput, { fontSize, minHeight: device.minTouchTarget }]}
        />
        <TouchableOpacity onPress={() => handleAsk(chatInput)} style={[styles.sendBtn, { minWidth: device.minTouchTarget }]}>
          <Text style={{ color: "#fff", fontSize }}>{t.send}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>

    <MapPickerModal
      visible={!!mapPickerFacility}
      facility={mapPickerFacility}
      onClose={() => setMapPickerFacility(null)}
      onSelect={(appKey) => {
        openMapApp(appKey, mapPickerFacility);
        setMapPickerFacility(null);
      }}
      onShare={() => {
        shareFacilityRoute(converted.plainText, mapPickerFacility, language);
        setMapPickerFacility(null);
      }}
      ui={{ fontSize, palette, t }}
    />
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 60 },
  badge: { alignSelf: "flex-start", color: "#fff", fontWeight: "700", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginBottom: 12 },
  plainText: { fontWeight: "600", lineHeight: 32 },
  aiHint: { fontStyle: "italic", opacity: 0.6, marginBottom: 6 },
  step: { marginTop: 4 },
  ttsBtn: { marginTop: 20, padding: 14, borderRadius: 12, alignItems: "center" },
  raw: { marginTop: 8, fontStyle: "italic", opacity: 0.8 },
  divider: { height: 1, backgroundColor: "#ddd", marginVertical: 24 },
  sectionTitle: { fontWeight: "700", marginBottom: 10 },
  qText: { fontWeight: "600", opacity: 0.7, marginBottom: 2 },
  aText: {},
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  voiceBtn: { padding: 14, borderRadius: 12, alignItems: "center", marginBottom: 6 },
  heardHint: { textAlign: "center", marginBottom: 8, fontStyle: "italic" },
  chatRow: { flexDirection: "row", gap: 8 },
  chatInput: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  sendBtn: { backgroundColor: "#555", paddingHorizontal: 16, justifyContent: "center", borderRadius: 10 },
});
