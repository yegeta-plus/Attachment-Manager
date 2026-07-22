import { useData, type RecurringPayment } from "@/contexts/DataContext";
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
function fmtDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }

const INTERVALS = ["weekly", "monthly", "every_10_days", "every_15_days", "yearly", "custom"];

function fmtInterval(interval: string) {
  if (interval === "weekly") return "weekly";
  if (interval === "monthly") return "monthly";
  if (interval === "yearly") return "yearly";
  if (interval === "custom") return "custom";
  const m = interval.match(/^every_(\d+)_days$/);
  if (m) return `every ${m[1]} days`;
  return interval.replace(/_/g, " ");
}
const CATEGORIES = ["Rent", "Internet", "Electricity", "Salary", "Water", "Insurance", "Subscription", "Other"];

function RecurringCard({ item, onDelete }: { item: RecurringPayment; onDelete: () => void }) {
  const { c } = useTheme();
  const { getWallet } = useData();
  const wallet = getWallet(item.walletId);
  const now = new Date(); const due = new Date(item.nextDue);
  const daysLeft = Math.ceil((due.getTime() - now.getTime()) / 86400000);
  const urgency = daysLeft <= 3 ? c.expense : daysLeft <= 7 ? c.accent : c.income;
  return (
    <Pressable style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]} onLongPress={onDelete}>
      <View style={[styles.iconBg, { backgroundColor: urgency + "22" }]}>
        <Feather name="repeat" size={18} color={urgency} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.cardTitle, { color: c.text }]}>{item.name}</Text>
        <Text style={[styles.cardSub, { color: c.textSecondary }]}>{item.category} · {fmtInterval(item.interval)} · {wallet?.name}</Text>
        <Text style={[styles.dueText, { color: urgency }]}>
          {daysLeft <= 0 ? "Due today!" : `Due in ${daysLeft} days (${fmtDate(item.nextDue)})`}
        </Text>
      </View>
      <Text style={[styles.cardAmount, { color: c.expense }]}>{fmt(item.amount)}</Text>
    </Pressable>
  );
}

function AddRecurringModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { wallets, addRecurring } = useData();
  const [name, setName] = useState(""); const [amount, setAmount] = useState(""); const [walletId, setWalletId] = useState(wallets[0]?.id ?? ""); const [category, setCategory] = useState("Rent"); const [interval, setInterval] = useState("monthly"); const [advanceMonths, setAdvanceMonths] = useState("0"); const [customDays, setCustomDays] = useState("7");
  const handleSave = () => {
    if (!name || !amount) { Alert.alert("Fill required fields"); return; }
    if (interval === "custom" && (parseInt(customDays) || 0) < 1) { Alert.alert("Enter custom days", "Must be at least 1 day."); return; }
    const adv = parseInt(advanceMonths) || 0;
    const resolvedInterval = interval === "custom" ? `every_${parseInt(customDays)}_days` : interval;
    const intervalDays = resolvedInterval === "weekly" ? 7 : resolvedInterval === "monthly" ? 30 : resolvedInterval === "yearly" ? 365 : (parseInt(resolvedInterval.match(/every_(\d+)_days/)?.[1] ?? "30") || 30);
    const nextDue = new Date(Date.now() + (adv > 0 ? adv * intervalDays : intervalDays) * 86400000).toISOString();
    addRecurring({ name, amount: parseFloat(amount), walletId, category, interval: resolvedInterval, advanceMonths: adv, lastPaid: new Date().toISOString(), active: true, nextDue });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setAmount(""); setCustomDays("7"); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Add Recurring Payment</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={name} onChangeText={setName} placeholder="e.g. Office Rent" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {CATEGORIES.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.chipText, { color: c.textSecondary }, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <Text style={[styles.label, { color: c.textSecondary }]}>Interval</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: interval === "custom" ? 10 : 16 }}>
            {INTERVALS.map((inv) => (
              <Pressable key={inv} onPress={() => setInterval(inv)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, interval === inv && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, interval === inv && { color: c.primary }]}>{fmtInterval(inv)}</Text>
              </Pressable>
            ))}
          </View>
          {interval === "custom" && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0, backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
                value={customDays}
                onChangeText={setCustomDays}
                keyboardType="number-pad"
                placeholder="e.g. 45"
                placeholderTextColor={c.textMuted}
              />
              <Text style={[styles.label, { color: c.textSecondary, marginBottom: 0 }]}>days</Text>
            </View>
          )}
          <Text style={[styles.label, { color: c.textSecondary }]}>Wallet</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 }}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, walletId === w.id && { color: w.color }]}>{w.name}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Advance Months Paid</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={advanceMonths} onChangeText={setAdvanceMonths} keyboardType="number-pad" placeholder="0" placeholderTextColor={c.textMuted} />
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: c.primaryForeground }]}>Add Payment</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function RecurringScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { recurringPayments, deleteRecurring } = useData();
  const [showAdd, setShowAdd] = useState(false);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const totalMonthly = recurringPayments.filter((r) => r.active && r.interval === "monthly").reduce((s, r) => s + r.amount, 0);
  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {totalMonthly > 0 && (
        <View style={[styles.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Monthly Recurring Total</Text>
          <Text style={[styles.summaryValue, { color: c.expense }]}>{fmt(totalMonthly)}</Text>
        </View>
      )}
      <FlatList
        data={recurringPayments}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => (
          <RecurringCard item={item} onDelete={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            Alert.alert("Delete", `Remove "${item.name}"?`, [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: () => deleteRecurring(item.id) },
            ]);
          }} />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 80 + bottomPad, gap: 10 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<View style={styles.empty}><Feather name="repeat" size={40} color={c.textMuted} /><Text style={[styles.emptyText, { color: c.textMuted }]}>No recurring payments</Text></View>}
      />
      <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
        <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Feather name="plus" size={22} color={c.primaryForeground} />
        </LinearGradient>
      </Pressable>
      <AddRecurringModal visible={showAdd} onClose={() => setShowAdd(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summaryCard: { marginHorizontal: 16, marginTop: 12, borderRadius: 16, padding: 16, borderWidth: 1 },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 24, fontWeight: "800" as const, marginTop: 4 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 14, borderWidth: 1 },
  iconBg: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 2 },
  cardTitle: { fontSize: 14, fontWeight: "600" as const },
  cardSub: { fontSize: 12, marginTop: 2 },
  dueText: { fontSize: 11, marginTop: 3, fontWeight: "600" as const },
  cardAmount: { fontSize: 14, fontWeight: "700" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const },
});
