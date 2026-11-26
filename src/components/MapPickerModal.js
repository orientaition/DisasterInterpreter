import React from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable } from "react-native";

// 실제 앱 로고 이미지 대신, 상표권 문제 없이 브랜드 느낌만 살린 색상 배지(이니셜)를 사용합니다.
const MAP_APPS = [
  { key: "kakao", label: "카카오맵", initial: "카", bg: "#FEE500", fg: "#191919" },
  { key: "naver", label: "네이버지도", initial: "N", bg: "#03C75A", fg: "#FFFFFF" },
  { key: "tmap", label: "티맵", initial: "T", bg: "#E6017E", fg: "#FFFFFF" },
];

/**
 * @param {boolean} visible
 * @param {{name:string}} facility
 * @param {(appKey: "kakao"|"naver"|"tmap") => void} onSelect
 * @param {() => void} onShare
 * @param {() => void} onClose
 * @param {{fontSize:number, palette:object, t:object}} ui - 접근성 폰트크기/색상/문구
 */
export default function MapPickerModal({ visible, facility, onSelect, onShare, onClose, ui }) {
  const { fontSize, palette, t } = ui;
  if (!facility) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: palette.bg }]} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={[styles.title, { fontSize: fontSize + 2, color: palette.text }]} numberOfLines={1}>
            {facility.name}
          </Text>
          <Text style={[styles.subtitle, { fontSize: fontSize - 3, color: palette.text }]}>{t.openInMaps}</Text>

          {MAP_APPS.map((app) => (
            <TouchableOpacity
              key={app.key}
              style={styles.row}
              onPress={() => onSelect(app.key)}
              accessibilityRole="button"
              accessibilityLabel={app.label}
            >
              <View style={[styles.badge, { backgroundColor: app.bg }]}>
                <Text style={[styles.badgeText, { color: app.fg }]}>{app.initial}</Text>
              </View>
              <Text style={[styles.rowLabel, { fontSize, color: palette.text }]}>{app.label}</Text>
              <Text style={[styles.chevron, { color: palette.text }]}>›</Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={[styles.row, { borderBottomWidth: 0, marginTop: 4 }]}
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel={t.shareRoute}
          >
            <View style={[styles.badge, { backgroundColor: "#8E8E93" }]}>
              <Text style={[styles.badgeText, { color: "#fff" }]}>↗</Text>
            </View>
            <Text style={[styles.rowLabel, { fontSize, color: palette.text }]}>{t.shareRoute}</Text>
            <Text style={[styles.chevron, { color: palette.text }]}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={[styles.cancelText, { fontSize }]}>{t.cancel}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#ccc", alignSelf: "center", marginBottom: 14 },
  title: { fontWeight: "700", textAlign: "center" },
  subtitle: { textAlign: "center", opacity: 0.6, marginTop: 2, marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#eee" },
  badge: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center", marginRight: 14 },
  badgeText: { fontWeight: "700", fontSize: 16 },
  rowLabel: { flex: 1, fontWeight: "600" },
  chevron: { fontSize: 22, opacity: 0.3 },
  cancelBtn: { marginTop: 16, alignItems: "center", paddingVertical: 12, backgroundColor: "#f2f2f2", borderRadius: 12 },
  cancelText: { fontWeight: "600" },
});
