import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type Loan, type LoanType } from "@/contexts/DataContext";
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

const LOAN_TYPES: { label: string; value: LoanType }[] = [
  { label: "Friend", value: "friend" }, { label: "Family", value: "family" },
  { label: "Partner", value: "partner" }, { label: "Bank", value: "bank" },
];

function LoanCard({ loan, onPay }: { loan: Loan; onPay: () => void }) {
  const { c } = useTheme();
  const typeColor = loan.type === "bank" ? c.transfer : loan.type === "partner" ? c.equb : c.loan;
  const progress = (loan.amount - loan.remaining) / loan.amount;
  const daysLeft = Math.ceil((new Date(loan.dueDate).getTime() - Date.now()) / 86400000);
  const urgent = daysLeft <= 7 && loan.active;
  return (
    <View style={[styles.card, { borderColor: typeColor + "44" }]}>
      <LinearGradient colors={[typeColor + "22", typeColor + "08"]} style={styles.cardGrad}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: c.text }]}>From {loan.lender}</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>{loan.type} loan · Due {fmtDate(loan.dueDate)}</Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <View style={[styles.badge, { backgroundColor: loan.active ? typeColor + "33" : c.incomeLight }]}>
              <Text style={[styles.badgeText, { color: loan.active ? typeColor : c.income }]}>{loan.active ? "Active" : "Paid Off"}</Text>
            </View>
            {urgent && (
              <View style={[styles.badge, { backgroundColor: c.expenseLight }]}>
                <Text style={[styles.badgeText, { color: c.expense }]}>{daysLeft}d left!</Text>
              </View>
            )}
          </View>
        </View>
        <View style={[styles.statsRow, { borderTopColor: "#FFFFFF11" }]}>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Total</Text><Text style={[styles.statValue, { color: typeColor }]}>{fmt(loan.amount)}</Text></View>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Remaining</Text><Text style={[styles.statValue, { color: c.expense }]}>{fmt(loan.remaining)}</Text></View>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Paid</Text><Text style={[styles.statValue, { color: c.income }]}>{fmt(loan.amount - loan.remaining)}</Text></View>
        </View>
        <View style={[styles.progressBar, { backgroundColor: "#FFFFFF22" }]}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` as `${number}%`, backgroundColor: c.income }]} />
        </View>
        <Text style={[styles.progressLabel, { color: c.textMuted }]}>{Math.round(progress * 100)}% repaid · {loan.payments.length} payment{loan.payments.length !== 1 ? "s" : ""}</Text>
        {loan.active && (
          <Pressable onPress={onPay} style={[styles.payBtn, { borderTopColor: "#FFFFFF11" }]}>
            <Text style={[styles.payBtnText, { color: typeColor }]}>Make Payment</Text>
            <Feather name="arrow-right" size={14} color={typeColor} />
          </Pressable>
        )}
      </LinearGradient>
    </View>
  );
}

function PayLoanModal({ visible, loan, onClose }: { visible: boolean; loan: Loan | null; onClose: () => void }) {
  const { c } = useTheme();
  const { wallets, payLoan } = useData();
  const { user } = useAuth();
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  if (!loan) return null;
  const handlePay = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert("Invalid Amount"); return; }
    if (amt > loan.remaining) { Alert.alert("Overpayment", `Max: ${fmt(loan.remaining)}`); return; }
    const ok = payLoan(loan.id, amt, walletId, user?.name);
    if (!ok) { Alert.alert("Insufficient Balance"); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Pay Loan</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <View style={[styles.infoBox, { backgroundColor: c.loanLight }]}>
          <Text style={[styles.infoLabel, { color: c.textSecondary }]}>Remaining Balance</Text>
          <Text style={[styles.infoValue, { color: c.loan }]}>{fmt(loan.remaining)}</Text>
        </View>
        <Text style={[styles.label, { color: c.textSecondary }]}>Payment Amount (ETB)</Text>
        <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
        <Text style={[styles.label, { color: c.textSecondary }]}>Pay from Wallet</Text>
        <View style={styles.chipRow}>
          {wallets.map((w) => (
            <Pressable key={w.id} onPress={() => setWalletId(w.id)}
              style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
              <Text style={[styles.chipText, { color: c.textSecondary }, walletId === w.id && { color: w.color }]}>{w.name}</Text>
              <Text style={[styles.chipSub, { color: c.textMuted }]}>{fmt(w.balance)}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={handlePay} style={styles.saveBtn}>
          <LinearGradient colors={[c.loan, "#EA580C"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Text style={[styles.saveBtnText, { color: "#fff" }]}>Confirm Payment</Text>
          </LinearGradient>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddLoanModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { wallets, addLoan } = useData();
  const [type, setType] = useState<LoanType>("friend");
  const [amount, setAmount] = useState("");
  const [lender, setLender] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [dueDays, setDueDays] = useState("90");
  const handleSave = () => {
    if (!amount || !lender) { Alert.alert("Fill required fields"); return; }
    const dueDate = new Date(Date.now() + parseInt(dueDays || "90") * 86400000).toISOString();
    addLoan({ type, amount: parseFloat(amount), lender, dueDate, walletId, active: true });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setLender(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Add Loan</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Loan Type</Text>
          <View style={styles.chipRow}>
            {LOAN_TYPES.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, type === t.value && { backgroundColor: c.loanLight, borderColor: c.loan }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, type === t.value && { color: c.loan }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Lender Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={lender} onChangeText={setLender} placeholder="Name or institution" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Due in (days)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={dueDays} onChangeText={setDueDays} keyboardType="number-pad" placeholder="90" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Receive into Wallet</Text>
          <View style={styles.chipRow}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, walletId === w.id && { color: w.color }]}>{w.name}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.loan, "#EA580C"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: "#fff" }]}>Add Loan</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function LoansScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { loans } = useData();
  const { canManageFinancials } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [paying, setPaying] = useState<Loan | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);
  const filtered = useMemo(() =>
    loans.filter((l) => inDateRange(l.dueDate, dateRange)),
    [loans, dateRange]
  );

  const active = filtered.filter((l) => l.active);
  const total = active.reduce((s, l) => s + l.remaining, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} style={{ marginTop: 8 }} />
      {total > 0 && (
        <View style={[styles.summaryCard, { backgroundColor: c.card, borderColor: c.loanLight }]}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Total Outstanding</Text>
          <Text style={[styles.summaryValue, { color: c.loan }]}>{fmt(total)}</Text>
          <Text style={[styles.summarySub, { color: c.textMuted }]}>{active.length} active loan{active.length !== 1 ? "s" : ""}</Text>
        </View>
      )}
      <FlatList
        data={filtered}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <LoanCard loan={item} onPay={() => setPaying(item)} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 80 + bottomPad, gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="trending-down" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No loans{datePreset !== "all" ? " in this period" : " yet"}</Text>
          </View>
        }
      />
      {canManageFinancials() && (
        <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
          <LinearGradient colors={[c.loan, "#EA580C"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Feather name="plus" size={22} color="#fff" />
          </LinearGradient>
        </Pressable>
      )}
      <AddLoanModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <PayLoanModal visible={!!paying} loan={paying} onClose={() => setPaying(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summaryCard: { marginHorizontal: 16, marginBottom: 8, borderRadius: 16, padding: 16, borderWidth: 1 },
  summaryLabel: { fontSize: 13 },
  summaryValue: { fontSize: 26, fontWeight: "800" as const, marginVertical: 4 },
  summarySub: { fontSize: 12 },
  card: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  cardGrad: { padding: 18 },
  cardTitle: { fontSize: 16, fontWeight: "700" as const },
  cardSub: { fontSize: 12, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: "600" as const },
  statsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  statLabel: { fontSize: 11, marginBottom: 4 },
  statValue: { fontSize: 14, fontWeight: "700" as const },
  progressBar: { height: 6, borderRadius: 3, marginTop: 12, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressLabel: { fontSize: 11, marginTop: 4 },
  payBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  payBtnText: { fontSize: 14, fontWeight: "600" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const },
  infoBox: { borderRadius: 12, padding: 14, marginBottom: 16 },
  infoLabel: { fontSize: 12 },
  infoValue: { fontSize: 20, fontWeight: "800" as const, marginTop: 4 },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  chipSub: { fontSize: 10, marginTop: 1 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const },
});
