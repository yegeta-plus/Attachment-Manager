import { useAuth } from "@/contexts/AuthContext";
import { useData, type Receivable, type ReceivableStatus } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { formatEthiopian } from "@/utils/ethiopianCalendar";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmt(n: number) { return `ETB ${n.toLocaleString("en-US", { minimumFractionDigits: 0 })}`; }
function fmtDate(s: string) { return formatEthiopian(s); }

const STATUS_CONFIG: Record<ReceivableStatus, { label: string; color: string }> = {
  outstanding: { label: "Outstanding", color: "#F59E0B" },
  partial: { label: "Partial", color: "#3B82F6" },
  collected: { label: "Collected", color: "#10B981" },
  written_off: { label: "Written Off", color: "#EF4444" },
};

function StatusBadge({ status }: { status: ReceivableStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <View style={{ backgroundColor: cfg.color + "22", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 }}>
      <Text style={{ color: cfg.color, fontSize: 11, fontWeight: "600" as const }}>{cfg.label}</Text>
    </View>
  );
}

function AddReceivableModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { addReceivable, categories } = useData();
  const { user } = useAuth();
  const [customerName, setCustomerName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState("Product Sales");
  const [note, setNote] = useState("");

  const reset = () => { setCustomerName(""); setAmount(""); setDueDate(""); setCategory("Product Sales"); setNote(""); };

  const handleAdd = () => {
    if (!customerName.trim()) { Alert.alert("Error", "Customer name is required."); return; }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { Alert.alert("Error", "Enter a valid amount."); return; }
    addReceivable({ customerName: customerName.trim(), amount: amt, category, note: note.trim() || undefined, dueDate: dueDate ? new Date(dueDate).toISOString() : undefined });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    reset(); onClose();
  };

  const inputStyle = [styles.input, { backgroundColor: c.cardElevated, borderColor: c.border, color: c.text }];
  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: c.card }]}>
          <View style={styles.sheetHandle} />
          <Text style={[styles.sheetTitle, { color: c.text }]}>New Receivable</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={[styles.label, { color: c.textSecondary }]}>Customer Name *</Text>
            <TextInput style={inputStyle} value={customerName} onChangeText={setCustomerName} placeholder="e.g. Abebe Kebede" placeholderTextColor={c.textMuted} />
            <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB) *</Text>
            <TextInput style={inputStyle} value={amount} onChangeText={setAmount} placeholder="0.00" placeholderTextColor={c.textMuted} keyboardType="decimal-pad" />
            <Text style={[styles.label, { color: c.textSecondary }]}>Due Date (YYYY-MM-DD)</Text>
            <TextInput style={inputStyle} value={dueDate} onChangeText={setDueDate} placeholder="2025-12-31" placeholderTextColor={c.textMuted} />
            <Text style={[styles.label, { color: c.textSecondary }]}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {["Product Sales", "Service Revenue", "Consulting", "Other"].map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)} style={[styles.chip, { borderColor: category === cat ? c.primary : c.border, backgroundColor: category === cat ? c.primaryLight : c.cardElevated }]}>
                  <Text style={{ color: category === cat ? c.primary : c.textSecondary, fontSize: 13, fontWeight: "600" as const }}>{cat}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={[styles.label, { color: c.textSecondary }]}>Note (optional)</Text>
            <TextInput style={inputStyle} value={note} onChangeText={setNote} placeholder="What was sold or delivered..." placeholderTextColor={c.textMuted} multiline numberOfLines={2} />
            <Pressable onPress={handleAdd} style={[styles.addBtn, { backgroundColor: c.primary }]}>
              <Text style={[styles.addBtnText, { color: c.background }]}>Add Receivable</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function CollectModal({ visible, receivable, onClose }: { visible: boolean; receivable: Receivable | null; onClose: () => void }) {
  const { c } = useTheme();
  const { wallets, collectReceivable } = useData();
  const { user } = useAuth();
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState("");
  const [note, setNote] = useState("");

  const inputStyle = [styles.input, { backgroundColor: c.cardElevated, borderColor: c.border, color: c.text }];

  const handleCollect = () => {
    if (!receivable) return;
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { Alert.alert("Error", "Enter a valid amount."); return; }
    if (!walletId) { Alert.alert("Error", "Select a wallet."); return; }
    const ok = collectReceivable(receivable.id, amt, walletId, note.trim() || undefined, user?.name);
    if (!ok) { Alert.alert("Error", "Collection failed. Check wallet balance."); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setWalletId(""); setNote("");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: c.card }]}>
          <View style={styles.sheetHandle} />
          <Text style={[styles.sheetTitle, { color: c.text }]}>Record Collection</Text>
          {receivable && (
            <Text style={{ color: c.textSecondary, marginBottom: 16 }}>
              Outstanding: <Text style={{ color: c.income, fontWeight: "700" as const }}>{fmt(receivable.outstanding)}</Text> from {receivable.customerName}
            </Text>
          )}
          <Text style={[styles.label, { color: c.textSecondary }]}>Amount Collected (ETB) *</Text>
          <TextInput style={inputStyle} value={amount} onChangeText={setAmount} placeholder="0.00" placeholderTextColor={c.textMuted} keyboardType="decimal-pad" />
          <Text style={[styles.label, { color: c.textSecondary }]}>Deposit to Wallet *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)} style={[styles.chip, { borderColor: walletId === w.id ? c.primary : c.border, backgroundColor: walletId === w.id ? c.primaryLight : c.cardElevated }]}>
                <Text style={{ color: walletId === w.id ? c.primary : c.textSecondary, fontSize: 13, fontWeight: "600" as const }}>{w.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={[styles.label, { color: c.textSecondary }]}>Note (optional)</Text>
          <TextInput style={inputStyle} value={note} onChangeText={setNote} placeholder="Payment reference..." placeholderTextColor={c.textMuted} />
          <Pressable onPress={handleCollect} style={[styles.addBtn, { backgroundColor: c.income }]}>
            <Text style={[styles.addBtnText, { color: "#fff" }]}>Confirm Collection</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type FilterStatus = "all" | ReceivableStatus;

export default function ReceivablesScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles2 = useMemo(() => makeStyles(c), [c]);
  const { receivables, writeOffReceivable, deleteReceivable } = useData();
  const { canManageFinancials } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [showAdd, setShowAdd] = useState(false);
  const [collectTarget, setCollectTarget] = useState<Receivable | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("all");

  const filtered = useMemo(() =>
    receivables.filter((r) => filter === "all" || r.status === filter),
    [receivables, filter]
  );

  const totalOutstanding = useMemo(() =>
    receivables.filter((r) => r.status === "outstanding" || r.status === "partial").reduce((s, r) => s + r.outstanding, 0),
    [receivables]
  );

  const handleWriteOff = (r: Receivable) => {
    Alert.alert("Write Off", `Mark ETB ${r.outstanding.toLocaleString()} from "${r.customerName}" as uncollectible?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Write Off", style: "destructive", onPress: () => { writeOffReceivable(r.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } },
    ]);
  };

  const handleDelete = (r: Receivable) => {
    Alert.alert("Delete", `Remove this receivable from "${r.customerName}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { deleteReceivable(r.id); } },
    ]);
  };

  const FILTERS: { label: string; value: FilterStatus }[] = [
    { label: "All", value: "all" },
    { label: "Outstanding", value: "outstanding" },
    { label: "Partial", value: "partial" },
    { label: "Collected", value: "collected" },
    { label: "Written Off", value: "written_off" },
  ];

  const renderItem = ({ item: r }: { item: Receivable }) => {
    const isActive = r.status === "outstanding" || r.status === "partial";
    return (
      <View style={[styles2.card, { borderColor: c.border }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles2.customerName, { color: c.text }]}>{r.customerName}</Text>
            <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 2 }}>Recorded {fmtDate(r.createdDate)}</Text>
          </View>
          <StatusBadge status={r.status} />
        </View>
        <View style={{ flexDirection: "row", gap: 16, marginBottom: 10 }}>
          <View>
            <Text style={{ color: c.textMuted, fontSize: 11 }}>Original</Text>
            <Text style={{ color: c.text, fontWeight: "700" as const, fontSize: 15 }}>{fmt(r.amount)}</Text>
          </View>
          {r.outstanding !== r.amount && (
            <View>
              <Text style={{ color: c.textMuted, fontSize: 11 }}>Outstanding</Text>
              <Text style={{ color: STATUS_CONFIG[r.status].color, fontWeight: "700" as const, fontSize: 15 }}>{fmt(r.outstanding)}</Text>
            </View>
          )}
          {r.dueDate && (
            <View>
              <Text style={{ color: c.textMuted, fontSize: 11 }}>Due</Text>
              <Text style={{ color: c.textSecondary, fontWeight: "600" as const, fontSize: 13 }}>{fmtDate(r.dueDate)}</Text>
            </View>
          )}
        </View>
        {r.note ? <Text style={{ color: c.textMuted, fontSize: 12, fontStyle: "italic" as const, marginBottom: 10 }}>{r.note}</Text> : null}
        {r.collections.length > 0 && (
          <Text style={{ color: c.textMuted, fontSize: 11, marginBottom: 10 }}>
            {r.collections.length} payment{r.collections.length > 1 ? "s" : ""} recorded
          </Text>
        )}
        {isActive && canManageFinancials() && (
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={() => { Haptics.selectionAsync(); setCollectTarget(r); }} style={[styles2.actionBtn, { backgroundColor: c.income + "22", flex: 1 }]}>
              <Feather name="dollar-sign" size={14} color={c.income} />
              <Text style={{ color: c.income, fontWeight: "600" as const, fontSize: 13 }}>Collect</Text>
            </Pressable>
            <Pressable onPress={() => handleWriteOff(r)} style={[styles2.actionBtn, { backgroundColor: c.expense + "22" }]}>
              <Feather name="x-circle" size={14} color={c.expense} />
              <Text style={{ color: c.expense, fontWeight: "600" as const, fontSize: 13 }}>Write Off</Text>
            </Pressable>
          </View>
        )}
        {!isActive && canManageFinancials() && (
          <Pressable onPress={() => handleDelete(r)} style={[styles2.actionBtn, { backgroundColor: c.expense + "11", alignSelf: "flex-start" as const }]}>
            <Feather name="trash-2" size={13} color={c.textMuted} />
            <Text style={{ color: c.textMuted, fontSize: 12 }}>Delete</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles2.header, { paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles2.backBtn}>
          <Feather name="arrow-left" size={22} color={c.text} />
        </Pressable>
        <Text style={[styles2.title, { color: c.text }]}>Receivables</Text>
        {canManageFinancials() && (
          <Pressable onPress={() => { Haptics.selectionAsync(); setShowAdd(true); }} style={[styles2.addIcon, { backgroundColor: c.primaryLight }]}>
            <Feather name="plus" size={20} color={c.primary} />
          </Pressable>
        )}
      </View>

      {totalOutstanding > 0 && (
        <View style={[styles2.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Feather name="trending-up" size={18} color={c.income} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.textMuted, fontSize: 12 }}>Total Outstanding</Text>
            <Text style={{ color: c.income, fontWeight: "800" as const, fontSize: 20 }}>{fmt(totalOutstanding)}</Text>
          </View>
          <View style={{ alignItems: "flex-end" as const }}>
            <Text style={{ color: c.textMuted, fontSize: 11 }}>Awaiting collection</Text>
            <Text style={{ color: c.text, fontWeight: "600" as const }}>{receivables.filter((r) => r.status === "outstanding" || r.status === "partial").length} open</Text>
          </View>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
        {FILTERS.map((f) => (
          <Pressable key={f.value} onPress={() => setFilter(f.value)} style={[styles2.filterChip, { borderColor: filter === f.value ? c.primary : c.border, backgroundColor: filter === f.value ? c.primaryLight : c.card }]}>
            <Text style={{ color: filter === f.value ? c.primary : c.textSecondary, fontWeight: "600" as const, fontSize: 13 }}>{f.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(r) => r.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 + insets.bottom }}
        ListEmptyComponent={
          <View style={{ alignItems: "center" as const, paddingTop: 60 }}>
            <Feather name="inbox" size={48} color={c.textMuted} />
            <Text style={{ color: c.textMuted, fontSize: 16, marginTop: 16 }}>No receivables</Text>
            <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 4 }}>
              {filter === "all" ? "Track money customers owe you" : `No ${filter.replace("_", " ")} receivables`}
            </Text>
          </View>
        }
      />

      <AddReceivableModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <CollectModal visible={!!collectTarget} receivable={collectTarget} onClose={() => setCollectTarget(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, maxHeight: "85%" as const },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#555", alignSelf: "center" as const, marginBottom: 16 },
  sheetTitle: { fontSize: 20, fontWeight: "800" as const, marginBottom: 20 },
  addBtn: { borderRadius: 14, padding: 16, alignItems: "center" as const, marginTop: 8 },
  addBtnText: { fontSize: 16, fontWeight: "700" as const },
});

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
    backBtn: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
    title: { flex: 1, fontSize: 22, fontWeight: "800" as const },
    addIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    summaryCard: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 4 },
    filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
    card: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12 },
    customerName: { fontSize: 16, fontWeight: "700" as const },
    actionBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  });
}
