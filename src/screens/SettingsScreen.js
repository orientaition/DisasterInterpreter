import React from "react";
import { Text, TouchableOpacity, Switch, StyleSheet, ScrollView, View, Vibration } from "react-native";
import * as Speech from "expo-speech";
import { useAccessibility, FONT_SIZES, NOTIFY_MODES, COLOR_MODES, LANGUAGES } from "../context/AccessibilityContext";
import { useDeviceProfile } from "../hooks/useDeviceProfile";
import { MSG_TYPES } from "../data/sampleAlerts";

// 카드 형태로 그룹을 묶어서, 관련 설정끼리 한눈에 들어오게 합니다.
function Card({ icon, title, children, palette }) {
  return (
    <View style={[styles.card, { backgroundColor: palette.bg, borderColor: "#e5e5e5" }]}>
      <Text style={[styles.cardTitle, { color: palette.text }]}>
        {icon} {title}
      </Text>
      {children}
    </View>
  );
}

// 가로로 나란히 놓고 하나만 고르는 항목 (글자크기, 언어 등)
// 폴더폰처럼 좁은 화면(isCompact)에서는 가로로 욱여넣으면 글자가 잘려서 세로로 쌓습니다.
function SegmentedRow({ options, value, onChange, fontSize, isCompact, minTouchTarget }) {
  return (
    <View style={[styles.segmentRow, isCompact && { flexDirection: "column" }]}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.segment,
              { minHeight: minTouchTarget },
              isCompact && { marginBottom: 8 },
              active && styles.segmentActive,
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={{
                fontSize: opt.previewSize || fontSize,
                color: active ? "#0072B2" : "#444",
                fontWeight: active ? "700" : "400",
              }}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function SettingsScreen({ navigation }) {
  const {
    fontSize, setFontSize,
    notifyMode, setNotifyMode,
    colorMode, setColorMode,
    language, setLanguage,
    enabledMsgTypes, toggleMsgType,
    regionFilterEnabled, setRegionFilterEnabled,
    autoOpenEnabled, setAutoOpenEnabled,
    pushToken,
    palette, t,
  } = useAccessibility();
  const device = useDeviceProfile();

  React.useLayoutEffect(() => {
    navigation.setOptions({ title: t.settings });
  }, [navigation, t]);

  // 설정에서 모드를 고르는 즉시 짧게 미리 들려주거나 진동시켜서
  // "이 모드가 실제로 어떻게 동작하는지" 바로 체감할 수 있게 합니다.
  function selectNotifyMode(mode) {
    setNotifyMode(mode);
    if (mode === NOTIFY_MODES.SOUND) {
      Speech.speak(t.previewMessage, { language: language === "ko" ? "ko-KR" : "en-US" });
    } else if (mode === NOTIFY_MODES.VIBRATE) {
      Vibration.vibrate(300);
    }
  }

  const notifyIcons = { [NOTIFY_MODES.SOUND]: "🔊", [NOTIFY_MODES.VIBRATE]: "📳", [NOTIFY_MODES.MUTE]: "🔕" };

  return (
    <ScrollView style={{ backgroundColor: "#F5F5F7" }} contentContainerStyle={[styles.container, { padding: device.spacing }]}>
      <Card icon="🔤" title={t.fontSizeLabel} palette={palette}>
        <SegmentedRow
          fontSize={16}
          value={fontSize}
          onChange={setFontSize}
          isCompact={device.isCompact}
          minTouchTarget={device.minTouchTarget}
          options={[
            { value: FONT_SIZES.NORMAL, label: t.normal, previewSize: 15 },
            { value: FONT_SIZES.LARGE, label: t.large, previewSize: 17 },
            { value: FONT_SIZES.XLARGE, label: t.xlarge, previewSize: 19 },
          ]}
        />
      </Card>

      <Card icon="🎨" title={t.colorblindLabel} palette={palette}>
        <View style={styles.switchRow}>
          <Text style={[styles.rowLabel, { fontSize: fontSize - 2, color: palette.text }]}>{t.colorblindDesc}</Text>
          <Switch
            value={colorMode === COLOR_MODES.COLORBLIND}
            onValueChange={(v) => setColorMode(v ? COLOR_MODES.COLORBLIND : COLOR_MODES.DEFAULT)}
          />
        </View>
      </Card>

      <Card icon="🔔" title={t.notifyLabel} palette={palette}>
        {[NOTIFY_MODES.SOUND, NOTIFY_MODES.VIBRATE, NOTIFY_MODES.MUTE].map((mode) => {
          const active = notifyMode === mode;
          const label = { [NOTIFY_MODES.SOUND]: t.sound, [NOTIFY_MODES.VIBRATE]: t.vibrate, [NOTIFY_MODES.MUTE]: t.mute }[mode];
          return (
            <TouchableOpacity
              key={mode}
              style={[styles.listOption, { minHeight: device.minTouchTarget }, active && styles.listOptionActive]}
              onPress={() => selectNotifyMode(mode)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Text style={{ fontSize: fontSize - 1 }}>{notifyIcons[mode]}  {label}</Text>
              {active && <Text style={{ color: "#0072B2", fontSize: fontSize - 1, fontWeight: "700" }}>✓</Text>}
            </TouchableOpacity>
          );
        })}
      </Card>

      <Card icon="🌐" title={t.languageLabel} palette={palette}>
        <SegmentedRow
          fontSize={16}
          value={language}
          onChange={setLanguage}
          isCompact={device.isCompact}
          minTouchTarget={device.minTouchTarget}
          options={[
            { value: LANGUAGES.KO, label: t.korean },
            { value: LANGUAGES.EN, label: t.english },
          ]}
        />
      </Card>

      <Card icon="🚨" title={t.autoOpenLabel} palette={palette}>
        <View style={styles.switchRow}>
          <Text style={[styles.rowLabel, { fontSize: fontSize - 2, color: palette.text }]}>{t.autoOpenDesc}</Text>
          <Switch value={autoOpenEnabled} onValueChange={setAutoOpenEnabled} />
        </View>
      </Card>

      <Card icon="📍" title={t.regionFilterLabel} palette={palette}>
        <View style={styles.switchRow}>
          <Text style={[styles.rowLabel, { fontSize: fontSize - 2, color: palette.text }]}>{t.regionFilterDesc}</Text>
          <Switch value={regionFilterEnabled} onValueChange={setRegionFilterEnabled} />
        </View>
      </Card>

      <Card icon="📨" title={t.msgTypeLabel} palette={palette}>
        {Object.values(MSG_TYPES).map((msgType) => (
          <View key={msgType} style={styles.switchRow}>
            <Text style={[styles.rowLabel, { fontSize: fontSize - 1, color: palette.text }]}>{msgType}</Text>
            <Switch value={enabledMsgTypes.includes(msgType)} onValueChange={() => toggleMsgType(msgType)} />
          </View>
        ))}
      </Card>

      <Card icon="🔔" title={t.pushTokenLabel} palette={palette}>
        <Text style={{ fontSize: fontSize - 3, color: palette.text, opacity: 0.7, marginBottom: 8 }}>
          {t.pushTokenDesc}
        </Text>
        <Text
          selectable
          style={{
            fontSize: fontSize - 3,
            color: pushToken ? palette.accent : palette.text,
            fontFamily: "monospace",
            backgroundColor: "#F5F5F7",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {pushToken || t.pushTokenLoading}
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: "700", marginBottom: 12, opacity: 0.75 },
  segmentRow: { flexDirection: "row", gap: 8 },
  segment: { flex: 1, borderWidth: 1.5, borderColor: "#ddd", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  segmentActive: { borderColor: "#0072B2", backgroundColor: "#E6F2FA" },
  listOption: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 13, paddingHorizontal: 4, borderRadius: 10, marginBottom: 4,
  },
  listOptionActive: { backgroundColor: "#F0F7FC" },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, minHeight: 48 },
  rowLabel: { flex: 1, marginRight: 12 },
});
