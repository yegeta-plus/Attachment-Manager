import { useData, type Asset, type AssetCondition } from "@/contexts/DataContext";
import colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const c = colors.dark;
function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }

const CONDITIONS: { label: string; value: AssetCondition; color: string }[] = [
  { label: "Excellent", value: "excellent", color: c.income },
  { label: "Good", value: "good", color: c.primary },
  { label: "Fair", value: "fair", color: c.accent },
  { label: "Poor", value: "poor", color: c.expense },
];

function AssetCard({ asset, onDelete }: { asset: Asset; onDelete: () => void }) {
  const cond = CONDITIONS.find((x) => x.value === asset.condition) ?? CONDITIONS[1];
  return (
    <Pressable style={styles.card} onLongPress={onDelete}>
      <View style={[styles.assetIcon, { backgroundColor: cond.color + "22" }]}>
        <Feather name="package" size={20} color={cond.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.assetName}>{asset.name}</Text>
        <Text style={styles.assetBranch}>{asset.branch}</Text>
        <View style={[styles.condBadge, { backgroundColor: cond.color + "22" }]}>
          <Text style={[styles.condText, { color: cond.color }]}>{cond.label}</Text>
        </View>
      </View>
      <Text style={[styles.assetValue, { color: c.primary }]}>{fmt(asset.value)}</Text>
    </Pressable>
  );
}

function AddAssetModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { addAsset } = useData();
  const [name, setName] = useState(""); const [value, setValue] = useState(""); const [condition, setCondition] = useState<AssetCondition>("good"); const [branch, setBranch] = useState("Main Branch");
  const handleSave = () => {
    if (!name || !value) { Alert.alert("Fill required fields"); return; }
    addAsset({ name, value: parseFloat(value), condition, branch, purchaseDate: new Date().toISOString() });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setValue(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <Text style={styles.sheetTitle}>Add Asset</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Asset Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. PS5, Office Chair" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Value (ETB)</Text>
          <TextInput style={styles.input} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Condition</Text>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            {CONDITIONS.map((cond) => (
              <Pressable key={cond.value} onPress={() => setCondition(cond.value)}
                style={[styles.chip, condition === cond.value && { backgroundColor: cond.color + "33", borderColor: cond.color }]}>
                <Text style={[styles.chipText, condition === cond.value && { color: cond.color }]}>{cond.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Branch</Text>
          <TextInput style={styles.input} value={branch} onChangeText={setBranch} placeholder="Branch name" placeholderTextColor={c.textMuted} />
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.transfer, "#2563EB"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Add Asset</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function AssetsScreen() {
  const insets = useSafeAreaInsets();
  const { assets, deleteAsset } = useData();
  const [showAdd, setShowAdd] = useState(false);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const totalValue = assets.reduce((s, a) => s + a.value, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {assets.length > 0 && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total Asset Value</Text>
          <Text style={[styles.summaryValue, { color: c.transfer }]}>{fmt(totalValue)}</Text>
          <Text style={styles.summarySub}>{assets.length} asset{assets.length !== 1 ? "s" : ""}</Text>
        </View>
      )}
      <FlatList
        data={assets}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <AssetCard asset={item} onDelete={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            Alert.alert("Delete Asset", `Remove "${item.name}"?`, [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: () => deleteAsset(item.id) },
            ]);
          }} />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 80 + bottomPad, gap: 10 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<View style={styles.empty}><Feather name="package" size={40} color={c.textMuted} /><Text style={styles.emptyText}>No assets tracked</Text></View>}
      />
      <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
        <LinearGradient colors={[c.transfer, "#2563EB"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Feather name="plus" size={22} color="#fff" />
        </LinearGradient>
      </Pressable>
      <AddAssetModal visible={showAdd} onClose={() => setShowAdd(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summaryCard: { backgroundColor: c.card, marginHorizontal: 16, marginTop: 12, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border, marginBottom: 4 },
  summaryLabel: { fontSize: 13, color: c.textSecondary },
  summaryValue: { fontSize: 24, fontWeight: "800" as const, marginVertical: 4 },
  summarySub: { fontSize: 12, color: c.textMuted },
  card: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border },
  assetIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  assetName: { fontSize: 14, fontWeight: "600" as const, color: c.text },
  assetBranch: { fontSize: 12, color: c.textMuted, marginTop: 2 },
  condBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: "flex-start", marginTop: 4 },
  condText: { fontSize: 11, fontWeight: "600" as const },
  assetValue: { fontSize: 14, fontWeight: "700" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  handle: { width: 40, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
  label: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
  input: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  chipText: { fontSize: 12, color: c.textSecondary },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#fff" },
});
