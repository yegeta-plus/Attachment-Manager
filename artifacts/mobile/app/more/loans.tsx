import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type Loan, type LoanType, type TxSplit } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { formatEthiopianShort } from "@/utils/ethiopianCalendar";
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
function fmtDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function todayISO() { return new Date().toISOString().slice(0, 10); }
function within14Days(dateStr: string): boolean {
  const d = new Date(dateStr);
  const limit = new Date(); limit.setDate(limit.getDate() - 14);
  return d >= limit;
}

const LOAN_TYPES: { label: string; value: LoanType }[] = [
  { label: "Friend", value: "friend" }, { label: "Family", value: "family" },
  { label: "Partner", value: "partner" }, { label: "Bank", value: "bank" },
];

function LoanCard({ loan, onPay, c, styles }: {
  loan: Loan;
  onPay: () => void;
  c: ThemeColors;
  styles: ReturnType<typeof makeStyles>;
}) {
  const { getWallet } = useData();
  const [expanded, setExpanded] = useState(false);
  const typeColor = loan.type === "bank" ? c.transfer : loan.type === "partner" ? c.equb : c.loan;
  const progress = (loan.amount - loan.remaining) / loan.amount;
  const daysLeft = Math.ceil((new Date(loan.dueDate).getTime() - Date.now()) / 86400000);
  const urgent = daysLeft <= 7 && loan.active;
  const sortedPayments = [...loan.payments].reverse();

  return (
    <View style={[styles.card, { borderColor: typeColor + "44" }]}>
      <LinearGradient colors={[typeColor + "22", typeColor + "08"]} style={styles.cardGrad}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: c.text }]}>From {loan.lender}</Text>
            <Text style={[styles.cardSub, { color: c.textSecondary }]}>
              {loan.type} loan · Due {fmtDate(loan.dueDate)}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <View style={[styles.badge, { backgroundColor: loan.active ? typeColor + "33" : c.incomeLight }]}>
              <Text style={[styles.badgeText, { color: loan.active ? typeColor : c.income }]}>
                {loan.active ? "Active" : "Paid Off"}
              </Text>
            </View>
            {urgent && (
              <View style={[styles.badge, { backgroundColor: c.expenseLight }]}>
                <Text style={[styles.badgeText, { color: c.expense }]}>{daysLeft}d left!</Text>
              </View>
            )}
          </View>
        </View>

        <View style={[styles.statsRow, { borderTopColor: typeColor + "22" }]}>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Total</Text><Text style={[styles.statValue, { color: typeColor }]}>{fmt(loan.amount)}</Text></View>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Remaining</Text><Text style={[styles.statValue, { color: c.expense }]}>{fmt(loan.remaining)}</Text></View>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Paid</Text><Text style={[styles.statValue, { color: c.income }]}>{fmt(loan.amount - loan.remaining)}</Text></View>
        </View>

        <View style={[styles.progressBar, { backgroundColor: typeColor + "22" }]}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` as `${number}%`, backgroundColor: c.income }]} />
        </View>
        <Text style={[styles.progressLabel, { color: c.textMuted }]}>
          {Math.round(progress * 100)}% repaid · {loan.payments.length} payment{loan.payments.length !== 1 ? "s" : ""}
        </Text>

        {loan.active && (
          <Pressable onPress={onPay} style={[styles.payBtn, { borderTopColor: typeColor + "22" }]}>
            <Text style={[styles.payBtnText, { color: typeColor }]}>Make Payment</Text>
            <Feather name="arrow-right" size={14} color={typeColor} />
          </Pressable>
        )}

        {loan.payments.length > 0 && (
          <>
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              style={[styles.histToggle, { borderTopColor: typeColor + "22" }]}
            >
              <Feather name={expanded ? "chevron-up" : "chevron-down"} size={13} color={c.textMuted} />
              <Text style={[styles.histToggleText, { color: c.textMuted }]}>
                {expanded ? "Hide" : "View"} payment history ({loan.payments.length})
              </Text>
            </Pressable>

            {expanded && (
              <View style={[styles.histList, { borderTopColor: typeColor + "22" }]}>
                {sortedPayments.map((p, i) => {
                  const w = getWallet(p.walletId);
                  return (
                    <View
                      key={p.id}
                      style={[
                        styles.histRow,
                        i < sortedPayments.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border + "33" },
                      ]}
                    >
                      <View style={[styles.histIconBox, { backgroundColor: c.incomeLight }]}>
                        <Feather name="check" size={12} color={c.income} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.histDate, { color: c.text }]}>{formatEthiopianShort(p.date)}</Text>
                        <Text style={[styles.histWallet, { color: c.textMuted }]}>{w?.name ?? "Unknown wallet"}</Text>
                      </View>
                      <Text style={[styles.histAmt, { color: c.expense }]}>-{fmt(p.amount)}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </LinearGradient>
    </View>
  );
}

function PayLoanModal({ visible, loan, onClose }: {
  visible: boolean; loan: Loan | null; onClose: () => void;
}) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { wallets, payLoan } = useData();
  const { user } = useAuth();

  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [payDate, setPayDate] = useState(todayISO());
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<{ walletId: string; amount: string }[]>(
    wallets.slice(0, 2).map((w) => ({ walletId: w.id, amount: "" }))
  );

  if (!loan) return null;

  const typeColor = loan.type === "bank" ? c.transfer : loan.type === "partner" ? c.equb : c.loan;
  const parsedAmount = parseFloat(amount.replace(/,/g, "")) || 0;
  const splitTotal = splits.reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
  const splitDiff = parsedAmount - splitTotal;

  const handlePay = () => {
    const d = new Date(payDate);
    if (isNaN(d.getTime())) { Alert.alert("Invalid date", "Use YYYY-MM-DD format."); return; }
    if (!within14Days(payDate)) { Alert.alert("Date too old", "Only within last 14 days allowed."); return; }

    const amt = splitMode ? splitTotal : parsedAmount;
    if (!amt || amt <= 0) { Alert.alert("Invalid Amount"); return; }
    if (amt > loan.remaining) { Alert.alert("Overpayment", `Max repayment: ${fmt(loan.remaining)}`); return; }

    if (splitMode) {
      const validSplits: TxSplit[] = splits
        .map((s) => ({ walletId: s.walletId, amount: parseFloat(s.amount) || 0 }))
        .filter((s) => s.amount > 0);
      if (validSplits.length === 0) { Alert.alert("Enter split amounts"); return; }
      const ok = payLoan(loan.id, amt, validSplits[0].walletId, user?.name, d.toISOString(), validSplits);
      if (!ok) { Alert.alert("Insufficient Balance", "One or more wallets don't have enough balance."); return; }
    } else {
      if (!walletId) { Alert.alert("Select a wallet"); return; }
      const ok = payLoan(loan.id, amt, walletId, user?.name, d.toISOString());
      if (!ok) { Alert.alert("Insufficient Balance"); return; }
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setSplitMode(false); onClose();
  };

  const updateSplitAmount = (idx: number, val: string) => {
    setSplits((prev) => prev.map((s, i) => i === idx ? { ...s, amount: val } : s));
  };
  const updateSplitWallet = (idx: number, wId: string) => {
    setSplits((prev) => prev.map((s, i) => i === idx ? { ...s, walletId: wId } : s));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Loan Repayment</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.infoBox, { backgroundColor: typeColor + "22" }]}>
            <Text style={[styles.infoLabel, { color: c.textSecondary }]}>
              Remaining — {loan.lender}
            </Text>
            <Text style={[styles.infoValue, { color: typeColor }]}>{fmt(loan.remaining)}</Text>
            <Text style={[styles.infoHint, { color: c.textMuted }]}>
              {loan.payments.length} payment{loan.payments.length !== 1 ? "s" : ""} made so far
            </Text>
          </View>

          <Text style={[styles.label, { color: c.textSecondary }]}>Payment Amount (ETB)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={c.textMuted}
            editable={!splitMode}
          />
          {parsedAmount > 0 && parsedAmount > loan.remaining && (
            <Text style={[styles.warnText, { color: c.expense }]}>
              ⚠ Exceeds remaining by {fmt(parsedAmount - loan.remaining)}
            </Text>
          )}

          <Text style={[styles.label, { color: c.textSecondary }]}>Payment Date (YYYY-MM-DD)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={payDate}
            onChangeText={setPayDate}
            placeholder={todayISO()}
            placeholderTextColor={c.textMuted}
          />
          <Text style={[styles.hint, { color: c.textMuted }]}>Within last 14 days only</Text>

          <View style={[styles.splitToggleRow, { borderColor: c.border }]}>
            <Text style={[styles.label, { color: c.textSecondary, marginBottom: 0 }]}>Split across wallets</Text>
            <Pressable
              onPress={() => setSplitMode((v) => !v)}
              style={[styles.toggle, { backgroundColor: splitMode ? c.loan : c.cardElevated, borderColor: c.border }]}
            >
              <View style={[styles.toggleKnob, { backgroundColor: "#fff", transform: [{ translateX: splitMode ? 18 : 2 }] }]} />
            </Pressable>
          </View>

          {!splitMode ? (
            <>
              <Text style={[styles.label, { color: c.textSecondary }]}>Pay from Wallet</Text>
              <View style={styles.chipRow}>
                {wallets.map((w) => (
                  <Pressable
                    key={w.id}
                    onPress={() => setWalletId(w.id)}
                    style={[
                      styles.chip,
                      { backgroundColor: c.cardElevated, borderColor: c.border },
                      walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: c.textSecondary }, walletId === w.id && { color: w.color }]}>
                      {w.name}
                    </Text>
                    <Text style={[styles.chipSub, { color: c.textMuted }]}>{fmt(w.balance)}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <View style={{ marginBottom: 16 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={[styles.label, { color: c.textSecondary, marginBottom: 0 }]}>Split Amounts</Text>
                <Text style={[styles.hint, { color: splitDiff === 0 ? c.income : c.accent, marginBottom: 0 }]}>
                  {parsedAmount === 0
                    ? `Total: ${fmt(splitTotal)}`
                    : splitDiff === 0
                    ? "✓ Balanced"
                    : `${fmt(Math.abs(splitDiff))} ${splitDiff > 0 ? "remaining" : "over"}`}
                </Text>
              </View>
              {splits.map((s, i) => (
                <View
                  key={i}
                  style={[styles.splitRow, { borderColor: c.border, backgroundColor: c.cardElevated }]}
                >
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {wallets.map((w) => (
                        <Pressable
                          key={w.id}
                          onPress={() => updateSplitWallet(i, w.id)}
                          style={[
                            styles.splitWalletChip,
                            { borderColor: c.border },
                            s.walletId === w.id && { backgroundColor: w.color + "22", borderColor: w.color },
                          ]}
                        >
                          <Text style={[styles.chipText, { color: s.walletId === w.id ? w.color : c.textSecondary }]}>
                            {w.name}
                          </Text>
                          <Text style={[styles.chipSub, { color: c.textMuted }]}>{fmt(w.balance)}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                  <TextInput
                    style={[styles.splitAmtInput, { color: c.text, borderColor: c.border }]}
                    value={s.amount}
                    onChangeText={(v) => updateSplitAmount(i, v)}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={c.textMuted}
                  />
                </View>
              ))}
              <Pressable
                onPress={() => setSplits((p) => [...p, { walletId: wallets[0]?.id ?? "", amount: "" }])}
                style={[styles.addSplitBtn, { borderColor: c.loan + "44" }]}
              >
                <Feather name="plus" size={14} color={c.loan} />
                <Text style={[styles.chipText, { color: c.loan }]}>Add wallet</Text>
              </Pressable>
              {splitTotal > 0 && (
                <View style={[styles.splitSummary, { backgroundColor: typeColor + "15", borderColor: typeColor + "44" }]}>
                  <Text style={[styles.splitSummaryLabel, { color: c.textSecondary }]}>Split total</Text>
                  <Text style={[styles.splitSummaryValue, { color: typeColor }]}>{fmt(splitTotal)}</Text>
                </View>
              )}
            </View>
          )}

          <Pressable onPress={handlePay} style={styles.saveBtn}>
            <LinearGradient
              colors={[c.loan, "#EA580C"]}
              style={styles.saveBtnGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={[styles.saveBtnText, { color: "#fff" }]}>Confirm Payment</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddLoanModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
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
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border },
                  type === t.value && { backgroundColor: c.loanLight, borderColor: c.loan }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, type === t.value && { color: c.loan }]}>
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Lender Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={lender} onChangeText={setLender} placeholder="Name or institution" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Due in (days from today)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={dueDays} onChangeText={setDueDays} keyboardType="number-pad" placeholder="90" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Receive into Wallet</Text>
          <View style={styles.chipRow}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border },
                  walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, walletId === w.id && { color: w.color }]}>
                  {w.name}
                </Text>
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
  const styles = useMemo(() => makeStyles(c), [c]);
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
  const totalRemaining = active.reduce((s, l) => s + l.remaining, 0);
  const totalPaid = loans.reduce((s, l) => s + (l.amount - l.remaining), 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} style={{ marginTop: 8 }} />

      {(totalRemaining > 0 || totalPaid > 0) && (
        <View style={[styles.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={styles.summaryRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Outstanding</Text>
              <Text style={[styles.summaryValue, { color: c.loan }]}>{fmt(totalRemaining)}</Text>
              <Text style={[styles.summarySub, { color: c.textMuted }]}>
                {active.length} active loan{active.length !== 1 ? "s" : ""}
              </Text>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: c.border }]} />
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Total Repaid</Text>
              <Text style={[styles.summaryValue, { color: c.income }]}>{fmt(totalPaid)}</Text>
              <Text style={[styles.summarySub, { color: c.textMuted }]}>all time</Text>
            </View>
          </View>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => (
          <LoanCard loan={item} onPay={() => setPaying(item)} c={c} styles={styles} />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 80 + bottomPad, gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="trending-down" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>
              No loans{datePreset !== "all" ? " in this period" : " yet"}
            </Text>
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

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    summaryCard: { marginHorizontal: 16, marginBottom: 8, borderRadius: 16, padding: 16, borderWidth: 1 },
    summaryRow: { flexDirection: "row", alignItems: "center" },
    summaryDivider: { width: 1, height: 48, marginHorizontal: 16 },
    summaryLabel: { fontSize: 12 },
    summaryValue: { fontSize: 22, fontWeight: "800" as const, marginVertical: 2 },
    summarySub: { fontSize: 11 },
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
    histToggle: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1 },
    histToggleText: { fontSize: 12 },
    histList: { marginTop: 10, paddingTop: 10, borderTopWidth: 1 },
    histRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
    histIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    histDate: { fontSize: 12, fontWeight: "600" as const },
    histWallet: { fontSize: 11, marginTop: 1 },
    histAmt: { fontSize: 12, fontWeight: "700" as const },
    empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
    emptyText: { fontSize: 15 },
    fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
    fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
    overlay: { flex: 1, backgroundColor: "#00000088" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
    handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
    sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 18, fontWeight: "700" as const },
    infoBox: { borderRadius: 12, padding: 14, marginBottom: 16 },
    infoLabel: { fontSize: 12 },
    infoValue: { fontSize: 22, fontWeight: "800" as const, marginTop: 4 },
    infoHint: { fontSize: 11, marginTop: 4 },
    label: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
    hint: { fontSize: 11, color: c.textMuted, marginTop: -12, marginBottom: 12 },
    warnText: { fontSize: 11, marginTop: -12, marginBottom: 12 },
    input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
    chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
    chipText: { fontSize: 13, color: c.textSecondary },
    chipSub: { fontSize: 10, marginTop: 2, color: c.textMuted },
    splitToggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, paddingBottom: 14, borderBottomWidth: 1 },
    toggle: { width: 42, height: 24, borderRadius: 12, borderWidth: 1, justifyContent: "center" as const },
    toggleKnob: { width: 18, height: 18, borderRadius: 9 },
    splitRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 8, gap: 8 },
    splitWalletChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, backgroundColor: "transparent" },
    splitAmtInput: { width: 80, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, height: 36, fontSize: 14, textAlign: "right" as const, color: c.text },
    addSplitBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderStyle: "dashed" as const, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 8 },
    splitSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1 },
    splitSummaryLabel: { fontSize: 12 },
    splitSummaryValue: { fontSize: 16, fontWeight: "700" as const },
    saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
    saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
    saveBtnText: { fontSize: 16, fontWeight: "700" as const },
    loanLight: { backgroundColor: "#F97316" + "22" },
  });
}
