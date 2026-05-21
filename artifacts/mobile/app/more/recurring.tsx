import { useData, type RecurringPayment } from "@/contexts/DataContext";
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
function fmtDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }

const INTERVALS = ["weekly", "monthly", "every_10_days", "every_15_days", "yearly"];
const CATEGORIES = ["Rent", "Internet", "Electricity", "Salary", "Water", "Insurance", "Subscription", "Other"];

function RecurringCard({ item, onDelete }: { item: RecurringPayment; onDelete: () => void }) {
  const { getWallet } = useData();
  const wallet = getWallet(item.walletId);
  const now = new Date(); const due = new Date(item.nextDue);
  const daysLeft = Math.ceil((due.getTime() - now.getTime()) / 86400000);
  const urgency = daysLeft <= 3 ? c.expense : daysLeft <= 7 ? c.accent : c.income;
  return (
    <Pressable style={styles.card} onLongPress={onDelete}>
      <View style={styles.cardLeft}>
        <View style={[styles.iconBg, { backgroundColor: urgency + "22" }]}>
          <Feather name="repeat" size={18} color={urgency} />
        </View>
        <View>
          <Text style={styles.cardTitle}>{item.name}</Text>
          <Text style={styles.cardSub}>{item.category} · {item.interval.replace("_", " ")} · {wallet?.name}</Text>
          <Text style={[styles.dueText, { color: urgency }]}>
            {daysLeft <= 0 ? "Due today!" : `Due in ${daysLeft} days (${fmtDate(item.nextDue)})`}
          </Text>
        </View>
      </View>
      <Text style={[styles.cardAmount, { color: c.expense }]}>{fmt(item.amount)}</Text>
    </Pressable>
  );
}

function AddRecurringModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { wallets, addRecurring } = useData();
  const [name, setName] = useState(""); const [amount, setAmount] = useState(""); const [walletId, setWalletId] = useState(wallets[0]?.id ?? ""); const [category, setCategory] = useState("Rent"); const [interval, setInterval] = useState("monthly"); const [advanceMonths, setAdvanceMonths] = useState("0");
  const handleSave = () => {
    if (!name || !amount) { Alert.alert("Fill required fields"); return; }
    const adv = parseInt(advanceMonths) || 0;
    const nextDue = new Date(Date.now() + (adv > 0 ? adv * 30 : 30) * 86400000).toISOString();
    addRecurring({ name, amount: parseFloat(amount), walletId, category, interval, advanceMonths: adv, lastPaid: new Date().toISOString(), active: true, nextDue });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setAmount(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <Text style={styles.sheetTitle}>Add Recurring Payment</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Office Rent" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Amount (ETB)</Text>
          <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {CATEGORIES.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.chip, category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.chipText, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <Text style={styles.label}>Interval</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 }}>
            {INTERVALS.map((inv) => (
              <Pressable key={inv} onPress={() => setInterval(inv)}
                style={[styles.chip, interval === inv && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                <Text style={[styles.chipText, interval === inv && { color: c.primary }]}>{inv.replace("_", " ")}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Wallet</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 }}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                style={[styles.chip, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, walletId === w.id && { color: w.color }]}>{w.name}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Advance Months Paid</Text>
          <TextInput style={styles.input} value={advanceMonths} onChangeText={setAdvanceMonths} keyboardType="number-pad" placeholder="0" placeholderTextColor={c.textMuted} />
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={["#00D4AA", "#00A884"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Add Payment</Text>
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
  const { recurringPayments, deleteRecurring } = useData();
  const [showAdd, setShowAdd] = useState(false);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const totalMonthly = recurringPayments.filter((r) => r.active && r.interval === "monthly").reduce((s, r) => s + r.amount, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {totalMonthly > 0 && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Monthly Recurring Total</Text>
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
        ListEmptyComponent={<View style={styles.empty}><Feather name="repeat" size={40} color={c.textMuted} /><Text style={styles.emptyText}>No recurring payments</Text></View>}
      />
      <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
        <LinearGradient colors={["#00D4AA", "#00A884"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Feather name="plus" size={22} color="#0A0E1A" />
        </LinearGradient>
      </Pressable>
      <AddRecurringModal visible={showAdd} onClose={() => setShowAdd(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summaryCard: { backgroundColor: c.card, marginHorizontal: 16, marginTop: 12, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border },
  summaryLabel: { fontSize: 13, color: c.textSecondary },
  summaryValue: { fontSize: 24, fontWeight: "800" as const, marginTop: 4 },
  card: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border },
  cardLeft: { flexDirection: "row", alignItems: "flex-start", gap: 12, flex: 1 },
  iconBg: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 2 },
  cardTitle: { fontSize: 14, fontWeight: "600" as const, color: c.text },
  cardSub: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
  dueText: { fontSize: 11, marginTop: 3, fontWeight: "600" as const },
  cardAmount: { fontSize: 14, fontWeight: "700" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
  handle: { width: 40, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
  label: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
  input: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  chipText: { fontSize: 13, color: c.textSecondary },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#0A0E1A" },
});
