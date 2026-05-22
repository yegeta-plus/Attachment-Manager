import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type Asset, type AssetCondition } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }
function fmtDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }

function getConditionColor(condition: AssetCondition, c: ThemeColors) {
  if (condition === "excellent") return c.income;
  if (condition === "good") return c.primary;
  if (condition === "fair") return c.accent;
  return c.expense;
}

const CONDITIONS: { label: string; value: AssetCondition }[] = [
  { label: "Excellent", value: "excellent" }, { label: "Good", value: "good" },
  { label: "Fair", value: "fair" }, { label: "Poor", value: "poor" },
];
const BRANCHES = ["Main Branch", "North Branch", "South Branch", "East Branch", "West Branch", "Online"];

function AssetCard({ asset, onPress, onDelete }: { asset: Asset; onPress: () => void; onDelete: () => void }) {
  const { c } = useTheme();
  const condColor = getConditionColor(asset.condition, c);
  return (
    <Pressable style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}
      onPress={onPress} onLongPress={onDelete}>
      <View style={[styles.assetIcon, { backgroundColor: condColor + "22" }]}>
        <Feather name="package" size={20} color={condColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.assetName, { color: c.text }]}>{asset.name}</Text>
        <Text style={[styles.assetMeta, { color: c.textMuted }]}>{asset.branch} · {fmtDate(asset.purchaseDate)}</Text>
        <View style={[styles.condBadge, { backgroundColor: condColor + "22" }]}>
          <Text style={[styles.condText, { color: condColor }]}>{asset.condition}</Text>
        </View>
      </View>
      <Text style={[styles.assetValue, { color: c.primary }]}>{fmt(asset.value)}</Text>
    </Pressable>
  );
}

function AssetFormModal({ visible, existing, onClose }: { visible: boolean; existing?: Asset | null; onClose: () => void }) {
  const { c } = useTheme();
  const { addAsset, updateAsset } = useData();
  const isEdit = !!existing;
  const [name, setName] = useState(existing?.name ?? "");
  const [value, setValue] = useState(existing?.value?.toString() ?? "");
  const [condition, setCondition] = useState<AssetCondition>(existing?.condition ?? "good");
  const [branch, setBranch] = useState(existing?.branch ?? "Main Branch");

  React.useEffect(() => {
    if (existing) {
      setName(existing.name); setValue(existing.value.toString());
      setCondition(existing.condition); setBranch(existing.branch);
    } else {
      setName(""); setValue(""); setCondition("good"); setBranch("Main Branch");
    }
  }, [existing]);

  const handleSave = () => {
    if (!name || !value) { Alert.alert("Fill required fields"); return; }
    if (isEdit && existing) {
      updateAsset(existing.id, { name, value: parseFloat(value), condition, branch });
    } else {
      addAsset({ name, value: parseFloat(value), condition, branch, purchaseDate: new Date().toISOString() });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>{isEdit ? "Edit Asset" : "Add Asset"}</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Asset Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={name} onChangeText={setName} placeholder="e.g. PS5, Office Chair" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Value (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Condition</Text>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}>
            {CONDITIONS.map((cond) => {
              const col = getConditionColor(cond.value, c);
              return (
                <Pressable key={cond.value} onPress={() => setCondition(cond.value)}
                  style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, condition === cond.value && { backgroundColor: col + "33", borderColor: col }]}>
                  <Text style={[styles.chipText, { color: c.textSecondary }, condition === cond.value && { color: col }]}>{cond.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Branch</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 }}>
            {BRANCHES.map((b) => (
              <Pressable key={b} onPress={() => setBranch(b)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, branch === b && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, branch === b && { color: c.primary }]}>{b}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.transfer, "#2563EB"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: "#fff" }]}>{isEdit ? "Save Changes" : "Add Asset"}</Text>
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
  const { c } = useTheme();
  const { assets, deleteAsset } = useData();
  const { canManageFinancials, canDelete } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [search, setSearch] = useState("");
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);
  const filtered = useMemo(() => {
    let list = assets.filter((a) => inDateRange(a.purchaseDate, dateRange));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((a) => a.name.toLowerCase().includes(q) || a.branch.toLowerCase().includes(q));
    }
    return list;
  }, [assets, dateRange, search]);

  const totalValue = filtered.reduce((s, a) => s + a.value, 0);

  const handleDelete = (asset: Asset) => {
    if (!canDelete()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Delete Asset", `Remove "${asset.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteAsset(asset.id) },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {/* Search bar */}
      <View style={[styles.searchBar, { backgroundColor: c.card, borderColor: c.border }]}>
        <Feather name="search" size={16} color={c.textMuted} style={{ marginRight: 8 }} />
        <TextInput style={[styles.searchInput, { color: c.text }]} value={search} onChangeText={setSearch} placeholder="Search assets..." placeholderTextColor={c.textMuted} />
        {search.length > 0 && <Pressable onPress={() => setSearch("")}><Feather name="x" size={16} color={c.textMuted} /></Pressable>}
      </View>

      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} />

      {filtered.length > 0 && (
        <View style={[styles.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Total Asset Value</Text>
          <Text style={[styles.summaryValue, { color: c.transfer }]}>{fmt(totalValue)}</Text>
          <Text style={[styles.summarySub, { color: c.textMuted }]}>{filtered.length} asset{filtered.length !== 1 ? "s" : ""}</Text>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(a) => a.id}
        renderItem={({ item }) => (
          <AssetCard
            asset={item}
            onPress={() => { if (canManageFinancials()) { setEditingAsset(item); setShowForm(true); } }}
            onDelete={() => handleDelete(item)}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 80 + bottomPad, gap: 10 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="package" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No assets{datePreset !== "all" ? " in this period" : " tracked"}</Text>
          </View>
        }
      />

      {canManageFinancials() && (
        <Pressable onPress={() => { setEditingAsset(null); setShowForm(true); }} style={[styles.fab, { bottom: 24 + bottomPad }]}>
          <LinearGradient colors={[c.transfer, "#2563EB"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Feather name="plus" size={22} color="#fff" />
          </LinearGradient>
        </Pressable>
      )}

      <AssetFormModal
        visible={showForm}
        existing={editingAsset}
        onClose={() => { setShowForm(false); setEditingAsset(null); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: { flexDirection: "row", alignItems: "center", marginHorizontal: 16, marginTop: 12, borderRadius: 12, paddingHorizontal: 14, height: 44, marginBottom: 8, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14 },
  summaryCard: { marginHorizontal: 16, marginBottom: 8, borderRadius: 16, padding: 16, borderWidth: 1 },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 24, fontWeight: "800" as const, marginVertical: 4 },
  summarySub: { fontSize: 12 },
  card: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 14, padding: 14, borderWidth: 1 },
  assetIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  assetName: { fontSize: 14, fontWeight: "600" as const },
  assetMeta: { fontSize: 11, marginTop: 2 },
  condBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: "flex-start" as const, marginTop: 4 },
  condText: { fontSize: 11, fontWeight: "600" as const, textTransform: "capitalize" as const },
  assetValue: { fontSize: 14, fontWeight: "700" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 12 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const },
});
