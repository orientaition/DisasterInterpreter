import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, AppState, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAccessibility } from "../context/AccessibilityContext";
import { useDeviceProfile } from "../hooks/useDeviceProfile";
import { sampleAlerts, MSG_TYPES } from "../data/sampleAlerts";
import { localizeAlertLabels } from "../services/aiService";
import { fetchLatestAlerts, isSampleFallback } from "../services/disasterApiService";
import { POLL_INTERVAL_MS } from "../config/disasterApi";
import { requestLocationPermission, getUserRegionTokens, filterAlertsByRegion, getCanonicalRegionLabel } from "../services/locationService";
import HelpModal from "../components/HelpModal";

const MSG_TYPE_ICON = { 긴급재난문자: "🚨", 안전안내문자: "ℹ️", 실종경보문자: "🔍" };

export default function HomeScreen({ navigation }) {
  const { fontSize, palette, t, language, enabledMsgTypes, regionFilterEnabled, autoOpenEnabled, notify } = useAccessibility();
  const device = useDeviceProfile();
  const [alerts, setAlerts] = useState(sampleAlerts);
  const [demoAlerts, setDemoAlerts] = useState([]); // 🧪 버튼으로 만든 알림 — 다음 새로고침에도 안 사라지게 별도 보관
  const [refreshing, setRefreshing] = useState(false);
  const [regionTokens, setRegionTokens] = useState([]);
  const [helpVisible, setHelpVisible] = useState(false);
  const intervalRef = useRef(null);
  const seenIdsRef = useRef(new Set(sampleAlerts.map((a) => a.id)));
  const hasLiveDataRef = useRef(false); // 한 번이라도 실시간 데이터를 성공적으로 받았는지

  useEffect(() => {
    (async () => {
      const granted = await requestLocationPermission();
      if (!granted) return;
      try {
        const tokens = await getUserRegionTokens();
        setRegionTokens(tokens);
      } catch (e) {
        console.error("[지역 확인 실패 — 전체 지역 표시]", e.message || e);
      }
    })();
  }, []);

  async function loadAlerts() {
    const result = await fetchLatestAlerts();
    const isFallback = isSampleFallback(result);

    // 한 번이라도 실시간 데이터를 받아온 뒤에는, 일시적인 API 실패로 샘플로
    // "되돌아가는" 것을 막습니다 — 촬영/시연 중 화면이 갑자기 바뀌는 걸 방지합니다.
    if (isFallback && hasLiveDataRef.current) {
      console.log("[재난문자] 일시적 실패로 샘플이 반환됨 — 기존 실시간 데이터 유지");
      return;
    }
    if (!isFallback) hasLiveDataRef.current = true;

    const newOnes = result.filter((a) => !seenIdsRef.current.has(a.id));
    if (newOnes.length > 0) {
      const { disasterLabel } = localizeAlertLabels(newOnes[0], language);
      notify(language === "en" ? `New alert: ${disasterLabel}` : `새 재난문자가 도착했어요: ${disasterLabel}`);
      newOnes.forEach((a) => seenIdsRef.current.add(a.id));

      // 실제 재난문자가 화면에 강제로 뜨는 것처럼, 긴급재난문자는 자동으로 상세 화면을 엽니다.
      // 상대적으로 급하지 않은 안전안내/실종경보문자는 목록 갱신 + 알림음만으로 충분합니다.
      if (autoOpenEnabled) {
        const urgent = newOnes.find((a) => a.msgType === MSG_TYPES.EMERGENCY);
        if (urgent) navigation.navigate("Detail", { alert: urgent });
      }
    }
    setAlerts(result);
  }

  useEffect(() => {
    loadAlerts();
    function startPolling() {
      if (intervalRef.current) return;
      intervalRef.current = setInterval(loadAlerts, POLL_INTERVAL_MS);
    }
    function stopPolling() {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    startPolling();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        loadAlerts();
        startPolling();
      } else {
        stopPolling();
      }
    });
    return () => {
      stopPolling();
      sub.remove();
    };
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    await loadAlerts();
    setRefreshing(false);
  }

  // 데모/촬영용 — 실제 긴급재난문자가 마침 안 올 수도 있어서, 같은 경로(알림+자동열기)를
  // 강제로 한 번 실행해볼 수 있게 만든 버튼입니다. 진짜 데이터가 아니라는 걸 표시에 명시합니다.
  function simulateNewEmergencyAlert() {
    const region = regionTokens.length > 0 ? getCanonicalRegionLabel(regionTokens) : "서울특별시 관악구";
    const demoAlert = {
      id: `demo-${Date.now()}`,
      createdAt: new Date().toISOString(),
      region,
      msgType: MSG_TYPES.EMERGENCY,
      disasterType: "폭염",
      severity: "경보",
      rawText: `[데모] ${region} 폭염경보 발효(체감 35도 이상). 한낮 야외활동을 자제하시고 냉방시설이 없는 경우 무더위쉼터를 이용하시기 바랍니다.`,
    };
    seenIdsRef.current.add(demoAlert.id);
    setDemoAlerts((prev) => [demoAlert, ...prev]);
    notify(language === "en" ? "New alert: Heat wave" : "새 재난문자가 도착했어요: 폭염");
    if (autoOpenEnabled) navigation.navigate("Detail", { alert: demoAlert });
  }

  const combinedAlerts = [...demoAlerts, ...alerts];
  const byType = combinedAlerts.filter((a) => enabledMsgTypes.includes(a.msgType));
  const visibleAlerts = regionFilterEnabled ? filterAlertsByRegion(byType, regionTokens) : byType;
  const canonicalRegionLabel = useMemo(() => getCanonicalRegionLabel(regionTokens), [regionTokens]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: t.appTitle,
      headerRight: () => (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            onPress={simulateNewEmergencyAlert}
            style={{ padding: 10 }}
            accessibilityRole="button"
            accessibilityLabel="데모: 새 긴급재난문자 시뮬레이션"
          >
            <Text style={{ fontSize: 20 }}>🧪</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setHelpVisible(true)}
            style={{ padding: 10 }}
            accessibilityRole="button"
            accessibilityLabel={t.helpTitle}
          >
            <Text style={{ fontSize: 20 }}>❓</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate("Settings")}
            style={{ padding: 10 }}
            accessibilityRole="button"
            accessibilityLabel={t.settings}
          >
            <Text style={{ fontSize: 22 }}>⚙</Text>
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, t, regionTokens, autoOpenEnabled, language]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: "#F5F5F7" }]}>
      {regionFilterEnabled && regionTokens.length > 0 && (
        <View style={[styles.regionBanner, { backgroundColor: palette.bg }]}>
          <Text style={{ fontSize: fontSize - 4, color: palette.text }}>
            📍 {canonicalRegionLabel} {t.regionFilterNote}
          </Text>
        </View>
      )}
      <FlatList
        data={visibleAlerts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: device.spacing }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={{ alignItems: "center", marginTop: 60 }}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>☀️</Text>
            <Text style={{ fontSize, color: palette.text, textAlign: "center" }}>{t.noAlerts}</Text>
          </View>
        }
        renderItem={({ item }) => {
          const { disasterLabel, severityLabel } = localizeAlertLabels(item, language);
          return (
            <TouchableOpacity
              style={[
                styles.card,
                {
                  backgroundColor: palette.bg,
                  borderLeftColor: palette.danger,
                  minHeight: device.minTouchTarget,
                  marginBottom: device.spacing * 0.7,
                },
              ]}
              onPress={() => navigation.navigate("Detail", { alert: item })}
              accessibilityRole="button"
              accessibilityLabel={`${item.region} ${disasterLabel} 알림, 자세히 보려면 두 번 탭하세요`}
            >
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
                <Text style={{ fontSize: fontSize - 3 }}>{MSG_TYPE_ICON[item.msgType] || "📨"} </Text>
                <Text style={[styles.msgType, { color: palette.text, fontSize: fontSize - 5 }]}>{item.msgType}</Text>
              </View>
              <Text style={[styles.cardTitle, { fontSize, color: palette.danger }]}>
                {disasterLabel} · {severityLabel}
              </Text>
              <Text style={[styles.cardRegion, { fontSize: fontSize - 2, color: palette.text }]}>{item.region}</Text>
            </TouchableOpacity>
          );
        }}
      />

      <HelpModal visible={helpVisible} onClose={() => setHelpVisible(false)} ui={{ fontSize, palette, t }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  regionBanner: { paddingVertical: 10, alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#eee" },
  card: { borderRadius: 14, borderLeftWidth: 5, padding: 16, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  msgType: { fontWeight: "600", opacity: 0.7 },
  cardTitle: { fontWeight: "700", marginBottom: 4 },
  cardRegion: {},
});
