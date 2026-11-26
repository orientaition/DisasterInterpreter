import React from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable, ScrollView } from "react-native";

/**
 * @param {boolean} visible
 * @param {() => void} onClose
 * @param {{fontSize:number, palette:object, t:object}} ui
 */
export default function HelpModal({ visible, onClose, ui }) {
  const { fontSize, palette, t } = ui;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: palette.bg }]} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={[styles.title, { fontSize: fontSize + 4, color: palette.text }]}>{t.helpTitle}</Text>

          <ScrollView style={{ maxHeight: 420 }}>
            {t.helpItems.map((item, i) => (
              <View key={i} style={styles.row}>
                <Text style={styles.emoji}>{item.icon}</Text>
                <Text style={[styles.rowText, { fontSize, color: palette.text }]}>{item.text}</Text>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity style={[styles.closeBtn, { backgroundColor: palette.accent }]} onPress={onClose}>
            <Text style={{ color: "#fff", fontSize, fontWeight: "700" }}>{t.gotIt}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#ccc", alignSelf: "center", marginBottom: 14 },
  title: { fontWeight: "700", textAlign: "center", marginBottom: 18 },
  row: { flexDirection: "row", alignItems: "flex-start", marginBottom: 16, gap: 12 },
  emoji: { fontSize: 26, width: 32 },
  rowText: { flex: 1, lineHeight: 26 },
  closeBtn: { marginTop: 10, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
});
