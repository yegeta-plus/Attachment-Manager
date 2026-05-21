import { useAuth } from "@/contexts/AuthContext";
import { useData, type Loan, type LoanType } from "@/contexts/DataContext";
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
function fmtDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }

const LOAN_TYPES: { label: string; value: LoanType }[] = [
  { label: "Friend", value: "friend" }, { label: "Family", value: "family" },
  { label: "Partner", value: "partner" }, { label: "Bank", value: "bank" },
];

function LoanCard({ loan, onPay }: { loan: Loan; onPay: () => void }) {
  const progress = (loan.amount - loan.remaining) / loan.amount;
  const typeColor = loan.type === "bank" ? c.transfer : loan.type === "partner" ? c.equb : c.loan;
  return (
    <View style={[styles.card, { borderColor: typeColor + "44" }]}>
      <LinearGradient colors={[typeColor + "22", typeColor + "08"]} style={styles.cardGrad}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <Text style={styles.cardTitle}>From {loan.lender}</Text>
            <Text style={styles.cardSub}>{loan.type} loan · Due {fmtDate(loan.dueDate)}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: loan.active ? typeColor + "33" : c.incomeLight }]}>
            <Text style={[styles.badgeText, { color: loan.active ? typeColor : c.income }]}>
              {loan.active ? "Active" : "Paid Off"}
            </Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={[styles.statValue, { color: typeColor }]}>{fmt(loan.amount)}</Text>
          </View>
          <View>
            <Text style={styles.statLabel}>Remaining</Text>
            <Text style={[styles.statValue, { color: c.expense }]}>{fmt(loan.remaining)}</Text>
          </View>
          <View>
            <Text style={styles.statLabel}>Paid</Text>
            <Text style={[styles.statValue, { color: c.income }]}>{fmt(loan.amount - loan.remaining)}</Text>
          </View>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` as `${number}%`, backgroundColor: c.income }]} />
        </View>
        <Text style={styles.progressLabel}>{Math.round(progress * 100)}% repaid · {loan.payments.length} payment{loan.payments.length !== 1 ? "s" : ""}</Text>
        {loan.active && (
          <Pressable onPress={onPay} style={styles.payBtn}>
            <Text style={[styles.payBtnText, { color: typeColor }]}>Make Payment</Text>
            <Feather name="arrow-right" size={14} color={typeColor} />
          </Pressable>
        )}
      </LinearGradient>
    </View>
  );
}

function PayLoanModal({ visible, loan, onClose }: { visible: boolean; loan: Loan | null; onClose: () => void }) {
  const { wallets, payLoan } = useData();
  const { user } = useAuth();
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  if (!loan) return null;
  const handlePay = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert("Invalid Amount"); return; }
    if (amt > loan.remaining) { Alert.alert("Overpayment", `Maximum payable is ${fmt(loan.remaining)}`); return; }
    const ok = payLoan(loan.id, amt, walletId, user?.name);
    if (!ok) { Alert.alert("Insufficient Balance"); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <Text style={styles.sheetTitle}>Pay Loan</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <View style={[styles.infoBox, { backgroundColor: c.loanLight }]}>
          <Text style={styles.infoLabel}>Remaining Balance</Text>
          <Text style={[styles.infoValue, { color: c.loan }]}>{fmt(loan.remaining)}</Text>
        </View>
        <Text style={styles.fieldLabel}>Payment Amount (ETB)</Text>
        <TextInput style={styles.fieldInput} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
        <Text style={styles.fieldLabel}>Pay from Wallet</Text>
        <View style={styles.chipRow}>
          {wallets.map((w) => (
            <Pressable key={w.id} onPress={() => setWalletId(w.id)}
              style={[styles.chip, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
              <Text style={[styles.chipText, walletId === w.id && { color: w.color }]}>{w.name}</Text>
              <Text style={styles.chipSub}>{fmt(w.balance)}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={handlePay} style={styles.saveBtn}>
          <LinearGradient colors={[c.loan, "#EA580C"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Text style={styles.saveBtnText}>Confirm Payment</Text>
          </LinearGradient>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddLoanModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { wallets, addLoan } = useData();
  const [type, setType] = useState<LoanType>("friend"); const [amount, setAmount] = useState(""); const [lender, setLender] = useState(""); const [dueDate, setDueDate] = useState(""); const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const handleSave = () => {
    if (!amount || !lender) { Alert.alert("Fill required fields"); return; }
    addLoan({ type, amount: parseFloat(amount), lender, dueDate: dueDate || new Date(Date.now() + 90 * 86400000).toISOString(), walletId, active: true });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setLender(""); setDueDate(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <Text style={styles.sheetTitle}>Add Loan</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.fieldLabel}>Loan Type</Text>
          <View style={styles.chipRow}>
            {LOAN_TYPES.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.chip, type === t.value && { backgroundColor: c.loanLight, borderColor: c.loan }]}>
                <Text style={[styles.chipText, type === t.value && { color: c.loan }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.fieldLabel}>Lender Name</Text>
          <TextInput style={styles.fieldInput} value={lender} onChangeText={setLender} placeholder="Name or institution" placeholderTextColor={c.textMuted} />
          <Text style={styles.fieldLabel}>Amount (ETB)</Text>
          <TextInput style={styles.fieldInput} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={styles.fieldLabel}>Receive into Wallet</Text>
          <View style={styles.chipRow}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                style={[styles.chip, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, walletId === w.id && { color: w.color }]}>{w.name}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.loan, "#EA580C"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Add Loan</Text>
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
  const { loans } = useData();
  const [showAdd, setShowAdd] = useState(false);
  const [paying, setPaying] = useState<Loan | null>(null);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const active = loans.filter((l) => l.active);
  const total = active.reduce((s, l) => s + l.remaining, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {total > 0 && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total Outstanding</Text>
          <Text style={[styles.summaryValue, { color: c.loan }]}>{fmt(total)}</Text>
          <Text style={styles.summarySub}>{active.length} active loan{active.length !== 1 ? "s" : ""}</Text>
        </View>
      )}
      <FlatList
        data={loans}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <LoanCard loan={item} onPay={() => setPaying(item)} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 80 + bottomPad, gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<View style={styles.empty}><Feather name="trending-down" size={40} color={c.textMuted} /><Text style={styles.emptyText}>No loans yet</Text></View>}
      />
      <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
        <LinearGradient colors={[c.loan, "#EA580C"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Feather name="plus" size={22} color="#fff" />
        </LinearGradient>
      </Pressable>
      <AddLoanModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <PayLoanModal visible={!!paying} loan={paying} onClose={() => setPaying(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  summaryCard: { backgroundColor: c.card, marginHorizontal: 16, marginTop: 12, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.loanLight },
  summaryLabel: { fontSize: 13, color: c.textSecondary },
  summaryValue: { fontSize: 26, fontWeight: "800" as const, marginVertical: 4 },
  summarySub: { fontSize: 12, color: c.textMuted },
  card: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  cardGrad: { padding: 18 },
  cardTitle: { fontSize: 16, fontWeight: "700" as const, color: c.text },
  cardSub: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: "600" as const },
  statsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: "#FFFFFF11" },
  statLabel: { fontSize: 11, color: c.textMuted, marginBottom: 4 },
  statValue: { fontSize: 14, fontWeight: "700" as const },
  progressBar: { height: 6, backgroundColor: "#FFFFFF22", borderRadius: 3, marginTop: 12, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressLabel: { fontSize: 11, color: c.textMuted, marginTop: 4 },
  payBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#FFFFFF11" },
  payBtnText: { fontSize: 14, fontWeight: "600" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  handle: { width: 40, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
  infoBox: { borderRadius: 12, padding: 14, marginBottom: 16 },
  infoLabel: { fontSize: 12, color: c.textSecondary },
  infoValue: { fontSize: 20, fontWeight: "800" as const, marginTop: 4 },
  fieldLabel: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
  fieldInput: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  chipText: { fontSize: 13, color: c.textSecondary },
  chipSub: { fontSize: 10, color: c.textMuted, marginTop: 1 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#fff" },
});
