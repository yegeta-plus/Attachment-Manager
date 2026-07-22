import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import DatePicker from "@/components/DatePicker";
import { useToast } from "@/components/Toast";
import { useData, type Transaction, type TransactionType, type TxSplit } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { formatEthiopianShort } from "@/utils/ethiopianCalendar";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Animated, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }

function todayISO() { return new Date().toISOString().slice(0, 10); }
function within14Days(dateStr: string): boolean {
  const d = new Date(dateStr);
  const limit = new Date(); limit.setDate(limit.getDate() - 14);
  return d >= limit;
}

type FilterType = TransactionType | "all" | "equb" | "loan";

const FILTER_OPTS: { label: string; value: FilterType }[] = [
  { label: "All", value: "all" },
  { label: "Income", value: "income" },
  { label: "Expense", value: "expense" },
  { label: "Credit", value: "credit_sale" },
  { label: "Transfer", value: "transfer" },
  { label: "Equb", value: "equb" },
  { label: "Loan", value: "loan" },
];

const TX_LABELS: Record<TransactionType, string> = {
  income: "Income", expense: "Expense", transfer: "Transfer", credit_sale: "Credit Sale",
  equb_payment: "Equb Payment", equb_payout: "Equb Payout",
  loan_payment: "Loan Payment", loan_received: "Loan Received",
  recurring: "Recurring",
};

function txColor(type: TransactionType, c: ThemeColors): string {
  if (type === "income" || type === "credit_sale" || type === "equb_payout" || type === "loan_received") return c.income;
  if (type === "transfer") return c.transfer;
  return c.expense;
}
function txSign(type: TransactionType): string {
  if (type === "income" || type === "credit_sale" || type === "equb_payout" || type === "loan_received") return "+";
  if (type === "transfer") return "↔";
  return "-";
}
function txIcon(type: TransactionType): "arrow-down-left" | "arrow-up-right" | "repeat" | "users" | "trending-down" | "credit-card" | "clock" {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return "arrow-down-left";
  if (type === "credit_sale") return "clock";
  if (type === "transfer") return "repeat";
  if (type === "equb_payment") return "users";
  if (type === "loan_payment") return "trending-down";
  if (type === "recurring") return "credit-card";
  return "arrow-up-right";
}
function txEffect(type: TransactionType, amount: number): number {
  if (type === "income" || type === "credit_sale" || type === "equb_payout" || type === "loan_received") return amount;
  if (type === "transfer") return 0;
  return -amount;
}

function dateGroupLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  d.setHours(0, 0, 0, 0);
  if (d.getTime() === today.getTime()) return "Today";
  if (d.getTime() === yesterday.getTime()) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function TxCard({
  tx, balanceAfter, onPress, c, styles,
}: {
  tx: Transaction;
  balanceAfter: number;
  onPress: () => void;
  c: ThemeColors;
  styles: ReturnType<typeof makeStyles>;
}) {
  const { getWallet } = useData();
  const wallet = getWallet(tx.walletId);
  const color = txColor(tx.type, c);
  const sign = txSign(tx.type);
  const canEdit = within14Days(tx.date);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.txCard, { backgroundColor: c.card, borderColor: c.border }, pressed && { opacity: 0.75 }]}
    >
      <View style={[styles.txAccent, { backgroundColor: color }]} />
      <View style={[styles.txIconBox, { backgroundColor: color + "20" }]}>
        <Feather name={txIcon(tx.type)} size={17} color={color} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={[styles.txCategory, { color: c.text }]} numberOfLines={1}>{tx.category}</Text>
          {tx.splits && tx.splits.length > 0 && (
            <View style={[styles.splitBadge, { backgroundColor: c.primaryLight }]}>
              <Feather name="layers" size={9} color={c.primary} />
              <Text style={[styles.splitBadgeText, { color: c.primary }]}>split</Text>
            </View>
          )}
          {!canEdit && (
            <View style={[styles.splitBadge, { backgroundColor: c.cardElevated }]}>
              <Feather name="lock" size={9} color={c.textMuted} />
            </View>
          )}
        </View>
        <Text style={[styles.txReason, { color: c.textSecondary }]} numberOfLines={1}>{tx.reason}</Text>
        <Text style={[styles.txMeta, { color: c.textMuted }]}>
          {wallet?.name ?? "?"} · {formatEthiopianShort(tx.date)}
        </Text>
        <Text style={[styles.txBalance, { color: c.textMuted }]}>Balance after: {fmt(balanceAfter)}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <Text style={[styles.txAmount, { color }]}>{sign}{fmt(tx.amount)}</Text>
        <Text style={[styles.txType, { color: c.textMuted }]}>{TX_LABELS[tx.type]}</Text>
      </View>
    </Pressable>
  );
}

function EditTransactionModal({
  visible, tx, onClose, onSaved,
}: {
  visible: boolean; tx: Transaction | null; onClose: () => void; onSaved: () => void;
}) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { updateTransaction, categories } = useData();
  const { user } = useAuth();
  const [category, setCategory] = useState(tx?.category ?? "");
  const [reason, setReason] = useState(tx?.reason ?? "");
  const [txDate, setTxDate] = useState(tx?.date?.slice(0, 10) ?? todayISO());
  const [editAmount, setEditAmount] = useState(tx?.amount.toFixed(2) ?? "");

  React.useEffect(() => {
    if (tx) { setCategory(tx.category); setReason(tx.reason); setTxDate(tx.date.slice(0, 10)); setEditAmount(tx.amount.toFixed(2)); }
  }, [tx]);

  if (!tx) return null;

  const handleSave = () => {
    const d = new Date(txDate);
    if (isNaN(d.getTime())) { Alert.alert("Invalid date"); return; }
    if (!within14Days(txDate)) { Alert.alert("Date too old", "Only within last 14 days allowed."); return; }
    const newAmt = parseFloat(editAmount.replace(/,/g, "")) || 0;
    const amountChanged = newAmt > 0 && Math.abs(newAmt - tx.amount) > 0.001;

    const applyUpdate = () => {
      const updates: Parameters<typeof updateTransaction>[1] = { category, reason, date: d.toISOString(), editedBy: user?.name };
      if (amountChanged) updates.amount = newAmt;
      updateTransaction(tx.id, updates);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    };

    if (amountChanged) {
      Alert.alert(
        "Change Amount?",
        `Updating from ETB ${tx.amount.toLocaleString()} → ETB ${newAmt.toLocaleString()}.\n\nWallet balances are NOT automatically adjusted — this only corrects the record. Add a separate correcting entry if the wallet needs updating.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Update Record", style: "destructive", onPress: applyUpdate },
        ]
      );
    } else {
      applyUpdate();
    }
  };

  const color = txColor(tx.type, c);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Edit Transaction</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.infoBanner, { backgroundColor: color + "18", borderColor: color + "44" }]}>
            <View>
              <Text style={[styles.infoBannerLabel, { color: c.textMuted }]}>{TX_LABELS[tx.type]}</Text>
              <Text style={[styles.infoBannerValue, { color }]}>{txSign(tx.type)}{fmt(tx.amount)}</Text>
            </View>
            <View style={[styles.infoBannerIconBox, { backgroundColor: color + "22" }]}>
              <Feather name={txIcon(tx.type)} size={20} color={color} />
            </View>
          </View>

          <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={editAmount}
            onChangeText={setEditAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={c.textMuted}
          />

          <DatePicker
            label="Payment Date"
            value={txDate}
            onChange={setTxDate}
            maxDaysBack={14}
          />

          <Text style={[styles.label, { color: c.textSecondary }]}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {categories.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border },
                    category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.chipText, { color: c.textSecondary }, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <Text style={[styles.label, { color: c.textSecondary }]}>Note</Text>
          <TextInput
            style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={reason}
            onChangeText={setReason}
            placeholder="Description..."
            placeholderTextColor={c.textMuted}
          />

          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: c.primaryForeground }]}>Save Changes</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function TxDetailModal({
  visible, tx, onClose, onEdit, onDelete,
}: {
  visible: boolean; tx: Transaction | null;
  onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { getWallet } = useData();
  const { canEdit, canDelete } = useAuth();
  if (!tx) return null;
  const color = txColor(tx.type, c);
  const wallet = getWallet(tx.walletId);
  const editable = within14Days(tx.date);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <View style={[styles.detailSheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={[styles.detailBanner, { backgroundColor: color + "18" }]}>
          <View style={[styles.detailIconCircle, { backgroundColor: color + "30" }]}>
            <Feather name={txIcon(tx.type)} size={24} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.detailTypeLabel, { color }]}>{TX_LABELS[tx.type]}</Text>
            <Text style={[styles.detailAmount, { color }]}>{txSign(tx.type)}{fmt(tx.amount)}</Text>
            <Text style={[styles.detailCategory, { color: c.text }]}>{tx.category}</Text>
          </View>
        </View>
        <View style={[styles.detailMeta, { borderTopColor: c.border }]}>
          <DetailRow icon="file-text" label="Note" value={tx.reason} c={c} />
          <DetailRow icon="briefcase" label="Wallet" value={wallet?.name ?? "Unknown"} c={c} />
          <DetailRow icon="calendar" label="Date" value={new Date(tx.date).toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" })} c={c} />
          {tx.splits && tx.splits.length > 0 && (
            <DetailRow icon="layers" label="Split" value={`Across ${tx.splits.length} wallets`} c={c} />
          )}
          {tx.editedBy && <DetailRow icon="edit-2" label="Edited by" value={tx.editedBy} c={c} />}
          {!editable && (
            <View style={[styles.lockRow, { backgroundColor: c.expenseLight, borderColor: c.expense + "44" }]}>
              <Feather name="lock" size={13} color={c.expense} />
              <Text style={[styles.lockText, { color: c.expense }]}>Locked — beyond 14-day edit window</Text>
            </View>
          )}
        </View>
        {(canEdit() || canDelete()) && editable && (
          <View style={[styles.actionBtns, { borderTopColor: c.border }]}>
            {canEdit() && (
              <Pressable style={[styles.actionBtn, { backgroundColor: c.primaryLight }]} onPress={onEdit}>
                <Feather name="edit-2" size={15} color={c.primary} />
                <Text style={[styles.actionBtnText, { color: c.primary }]}>Edit</Text>
              </Pressable>
            )}
            {canDelete() && (
              <Pressable style={[styles.actionBtn, { backgroundColor: c.expenseLight }]} onPress={onDelete}>
                <Feather name="trash-2" size={15} color={c.expense} />
                <Text style={[styles.actionBtnText, { color: c.expense }]}>Delete</Text>
              </Pressable>
            )}
          </View>
        )}
        <Pressable style={[styles.closeRow, { borderTopColor: c.border }]} onPress={onClose}>
          <Text style={[styles.closeRowText, { color: c.textSecondary }]}>Close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function DetailRow({ icon, label, value, c }: { icon: "file-text" | "briefcase" | "calendar" | "layers" | "edit-2"; label: string; value: string; c: ThemeColors }) {
  const styles = useMemo(() => makeStyles(c), [c]);
  return (
    <View style={styles.detailRow}>
      <Feather name={icon} size={13} color={c.textMuted} style={{ marginTop: 1 }} />
      <Text style={[styles.detailRowLabel, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.detailRowValue, { color: c.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function AddTransactionModal({ visible, onClose, onAdded, initialType }: {
  visible: boolean; onClose: () => void; onAdded: () => void; initialType?: TransactionType;
}) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { wallets, addTransaction, addReceivable, categories } = useData();
  const { user } = useAuth();
  const [type, setType] = useState<TransactionType>(initialType ?? "income");

  useEffect(() => {
    if (visible && initialType) {
      if (initialType === "credit_sale") { setType("income"); setCreditToggle(true); }
      else { setType(initialType); setCreditToggle(false); }
    }
  }, [visible, initialType]);

  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id ?? "");
  const [category, setCategory] = useState(categories[0] ?? "Other");
  const [reason, setReason] = useState("");
  const [txDate, setTxDate] = useState(todayISO());
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<{ walletId: string; amount: string }[]>(
    wallets.slice(0, 2).map((w) => ({ walletId: w.id, amount: "" }))
  );

  const [customerName, setCustomerName] = useState("");
  const [creditToggle, setCreditToggle] = useState(false);

  // reset credit toggle when switching away from income
  useEffect(() => { if (type !== "income") setCreditToggle(false); }, [type]);

  const typeOptions: { label: string; value: TransactionType; color: string }[] = [
    { label: "Income", value: "income", color: c.income },
    { label: "Expense", value: "expense", color: c.expense },
    { label: "Transfer", value: "transfer", color: c.transfer },
  ];

  const splitTotal = splits.reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
  const totalAmt = splitMode ? splitTotal : parseFloat(amount.replace(/,/g, "")) || 0;

  const handleSave = () => {
    const d = new Date(txDate);
    if (isNaN(d.getTime())) { Alert.alert("Invalid date"); return; }
    if (!within14Days(txDate)) { Alert.alert("Date too old", "Only within last 14 days allowed."); return; }

    if (type === "income" && creditToggle) {
      if (!totalAmt || totalAmt <= 0) { Alert.alert("Invalid Amount"); return; }
      if (!customerName.trim()) { Alert.alert("Customer Name Required", "Enter the customer's name for the credit sale."); return; }
      addTransaction({
        type: "credit_sale", amount: totalAmt, walletId: walletId || wallets[0]?.id,
        category, reason: customerName.trim() + (reason ? " — " + reason : ""),
        date: d.toISOString(), createdBy: user?.name ?? "User",
      });
      addReceivable({
        customerName: customerName.trim(),
        amount: totalAmt,
        dueDate: new Date(d.getTime() + 30 * 86400000).toISOString().slice(0, 10),
        category,
        note: reason || undefined,
      });
    } else if (splitMode) {
      const validSplits: TxSplit[] = splits
        .map((s) => ({ walletId: s.walletId, amount: parseFloat(s.amount) || 0 }))
        .filter((s) => s.amount > 0);
      if (validSplits.length === 0) { Alert.alert("Enter amounts for splits"); return; }
      const ok = addTransaction({
        type, amount: splitTotal, walletId: validSplits[0].walletId, splits: validSplits,
        category, reason: reason || category, date: d.toISOString(), createdBy: user?.name ?? "User",
      });
      if (!ok) { Alert.alert("Insufficient Balance", "One or more wallets lack funds."); return; }
    } else {
      if (!totalAmt || totalAmt <= 0) { Alert.alert("Invalid Amount"); return; }
      if (!walletId) { Alert.alert("Select Wallet"); return; }
      const ok = addTransaction({
        type, amount: totalAmt, walletId,
        toWalletId: type === "transfer" ? toWalletId : undefined,
        category, reason: reason || category,
        date: d.toISOString(), createdBy: user?.name ?? "User",
      });
      if (!ok) { Alert.alert("Insufficient Balance"); return; }
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setReason(""); setCustomerName(""); setSplitMode(false); setCreditToggle(false);
    onAdded();
    onClose();
  };

  const updateSplitAmount = (idx: number, val: string) =>
    setSplits((prev) => prev.map((s, i) => i === idx ? { ...s, amount: val } : s));
  const updateSplitWallet = (idx: number, wId: string) =>
    setSplits((prev) => prev.map((s, i) => i === idx ? { ...s, walletId: wId } : s));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>New Transaction</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Type</Text>
          <View style={styles.typeRow}>
            {typeOptions.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.typeChip, { backgroundColor: c.cardElevated, borderColor: c.border },
                  type === t.value && { backgroundColor: t.color + "25", borderColor: t.color }]}>
                <Feather name={t.value === "income" ? "arrow-down-left" : t.value === "expense" ? "arrow-up-right" : "repeat"} size={14} color={type === t.value ? t.color : c.textMuted} />
                <Text style={[styles.typeChipText, { color: c.textSecondary }, type === t.value && { color: t.color }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          {type === "income" && (
            <View style={[styles.splitToggleRow, { borderColor: c.border, marginBottom: 4 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: c.textSecondary, marginBottom: 0 }]}>Sale on Credit</Text>
                <Text style={{ fontSize: 11, color: c.textMuted, marginTop: 2 }}>Record income & create a receivable</Text>
              </View>
              <Pressable onPress={() => { setCreditToggle((v) => !v); Haptics.selectionAsync(); }}
                style={[styles.toggle, { backgroundColor: creditToggle ? "#8B5CF6" : c.cardElevated, borderColor: c.border }]}>
                <View style={[styles.toggleKnob, { backgroundColor: "#fff", transform: [{ translateX: creditToggle ? 18 : 2 }] }]} />
              </Pressable>
            </View>
          )}

          <DatePicker label="Date" value={txDate} onChange={setTxDate} maxDaysBack={14} />

          {type === "income" && creditToggle && (
            <>
              <Text style={[styles.label, { color: c.textSecondary }]}>Customer Name *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="Who is buying on credit?"
                placeholderTextColor={c.textMuted}
              />
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 10, padding: 10, marginBottom: 16, backgroundColor: "#8B5CF622", borderWidth: 1, borderColor: "#8B5CF644" }}>
                <Feather name="info" size={14} color="#8B5CF6" style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: 12, color: "#8B5CF6", lineHeight: 17 }}>
                  Sale is recorded as income and a receivable is created. Wallet balance stays unchanged until the customer pays.
                </Text>
              </View>
            </>
          )}

          {type !== "transfer" && !(type === "income" && creditToggle) && (
            <View style={[styles.splitToggleRow, { borderColor: c.border }]}>
              <Text style={[styles.label, { color: c.textSecondary, marginBottom: 0 }]}>Split across wallets</Text>
              <Pressable onPress={() => setSplitMode((v) => !v)}
                style={[styles.toggle, { backgroundColor: splitMode ? c.primary : c.cardElevated, borderColor: c.border }]}>
                <View style={[styles.toggleKnob, { backgroundColor: "#fff", transform: [{ translateX: splitMode ? 18 : 2 }] }]} />
              </Pressable>
            </View>
          )}

          {!splitMode ? (
            <>
              <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
              <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
                value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />

              <Text style={[styles.label, { color: c.textSecondary }]}>{type === "transfer" ? "From Wallet" : "Wallet"}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {wallets.map((w) => (
                    <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                      style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border },
                        walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                      <Text style={[styles.chipText, { color: c.textSecondary }, walletId === w.id && { color: w.color }]}>{w.name}</Text>
                      <Text style={[styles.chipSub, { color: c.textMuted }]}>{fmt(w.balance)}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              {type === "transfer" && (
                <>
                  <Text style={[styles.label, { color: c.textSecondary }]}>To Wallet</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {wallets.filter((w) => w.id !== walletId).map((w) => (
                        <Pressable key={w.id} onPress={() => setToWalletId(w.id)}
                          style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border },
                            toWalletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                          <Text style={[styles.chipText, { color: c.textSecondary }, toWalletId === w.id && { color: w.color }]}>{w.name}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                </>
              )}
            </>
          ) : (
            <View style={{ marginBottom: 16 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={[styles.label, { color: c.textSecondary, marginBottom: 0 }]}>Split Amounts</Text>
                <Text style={[styles.hint, { color: c.textSecondary, marginBottom: 0 }]}>Total: {fmt(splitTotal)}</Text>
              </View>
              {splits.map((s, i) => (
                <View key={i} style={[styles.splitRow, { borderColor: c.border, backgroundColor: c.cardElevated }]}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {wallets.map((w) => (
                        <Pressable key={w.id} onPress={() => updateSplitWallet(i, w.id)}
                          style={[styles.splitChip, { borderColor: c.border },
                            s.walletId === w.id && { backgroundColor: w.color + "22", borderColor: w.color }]}>
                          <Text style={[styles.chipText, { color: s.walletId === w.id ? w.color : c.textSecondary, fontSize: 12 }]}>{w.name}</Text>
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
              <Pressable onPress={() => setSplits((p) => [...p, { walletId: wallets[0]?.id ?? "", amount: "" }])}
                style={[styles.addSplitBtn, { borderColor: c.primary + "44" }]}>
                <Feather name="plus" size={14} color={c.primary} />
                <Text style={[styles.chipText, { color: c.primary }]}>Add wallet</Text>
              </Pressable>
            </View>
          )}

          <Text style={[styles.label, { color: c.textSecondary }]}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {categories.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border },
                    category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.chipText, { color: c.textSecondary }, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <Text style={[styles.label, { color: c.textSecondary }]}>Note (optional)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
            value={reason} onChangeText={setReason} placeholder="Description..." placeholderTextColor={c.textMuted} />

          {totalAmt > 0 && (
            <View style={[styles.totalPreview, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
              <Text style={[styles.hint, { color: c.textMuted, marginBottom: 0 }]}>Total</Text>
              <Text style={[styles.totalAmt, { color: type === "income" ? c.income : type === "transfer" ? c.transfer : c.expense }]}>
                {txSign(type)}{fmt(totalAmt)}
              </Text>
            </View>
          )}

          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: c.primaryForeground }]}>Save Transaction</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { transactions, wallets, deleteTransaction } = useData();
  const { canDelete, canEdit, canManageFinancials } = useAuth();
  const { showToast, ToastEl } = useToast();
  const params = useLocalSearchParams<{ openAdd?: string }>();
  const [typeFilter, setTypeFilter] = useState<FilterType>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [addInitialType, setAddInitialType] = useState<TransactionType>("income");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  // Scroll-hide filter bar
  const filterAnim = useRef(new Animated.Value(1)).current;
  const lastScrollY = useRef(0);
  const filterShown = useRef(true);

  const onScrollList = (e: { nativeEvent: { contentOffset: { y: number } } }) => {
    const y = e.nativeEvent.contentOffset.y;
    if (y > 50 && y > lastScrollY.current + 4 && filterShown.current) {
      filterShown.current = false;
      Animated.timing(filterAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    } else if ((y < 10 || y < lastScrollY.current - 25) && !filterShown.current) {
      filterShown.current = true;
      Animated.timing(filterAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
    }
    lastScrollY.current = y;
  };

  useEffect(() => {
    const t = params.openAdd;
    if (t === "income" || t === "expense" || t === "transfer") {
      setAddInitialType(t);
      setShowAdd(true);
    }
  }, [params.openAdd]);

  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);

  const filtered = useMemo(() => {
    let list = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    list = list.filter((t) => inDateRange(t.date, dateRange));
    if (typeFilter !== "all") {
      list = list.filter((t) => {
        if (typeFilter === "income") return t.type === "income" || t.type === "equb_payout" || t.type === "loan_received";
        if (typeFilter === "expense") return t.type === "expense" || t.type === "recurring";
        if (typeFilter === "equb") return t.type === "equb_payment" || t.type === "equb_payout";
        if (typeFilter === "loan") return t.type === "loan_payment" || t.type === "loan_received";
        return t.type === typeFilter;
      });
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((t) => t.category.toLowerCase().includes(q) || t.reason.toLowerCase().includes(q));
    }
    return list;
  }, [transactions, typeFilter, dateRange, search]);

  const runningBalances = useMemo(() => {
    const currentTotal = wallets.reduce((s, w) => s + w.balance, 0);
    const balances: number[] = [];
    let running = currentTotal;
    for (const tx of filtered) {
      balances.push(running);
      running -= txEffect(tx.type, tx.amount);
    }
    return balances;
  }, [filtered, wallets]);

  const grouped = useMemo(() => {
    const map = new Map<string, { tx: Transaction; balanceAfter: number }[]>();
    filtered.forEach((tx, i) => {
      const key = dateGroupLabel(tx.date);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({ tx, balanceAfter: runningBalances[i] ?? 0 });
    });
    return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
  }, [filtered, runningBalances]);

  const handleTxPress = (tx: Transaction) => {
    Haptics.selectionAsync();
    setSelectedTx(tx);
  };

  const handleDelete = (tx: Transaction) => {
    setSelectedTx(null);
    Alert.alert("Delete Transaction", `Remove this ${TX_LABELS[tx.type]} of ${fmt(tx.amount)}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive", onPress: () => {
          deleteTransaction(tx.id);
          showToast("Transaction deleted", "error");
        },
      },
    ]);
  };

  const totalIn = filtered.filter((t) => txEffect(t.type, t.amount) > 0).reduce((s, t) => s + t.amount, 0);
  const totalOut = filtered.filter((t) => txEffect(t.type, t.amount) < 0).reduce((s, t) => s + t.amount, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {ToastEl}
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <View>
          <Text style={[styles.pageTitle, { color: c.text }]}>Transactions</Text>
          <Text style={[styles.pageSub, { color: c.textMuted }]}>{filtered.length} record{filtered.length !== 1 ? "s" : ""}</Text>
        </View>
        {canManageFinancials() && (
          <Pressable onPress={() => setShowAdd(true)} style={styles.addBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.addBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Feather name="plus" size={18} color={c.primaryForeground} />
              <Text style={[styles.addBtnText, { color: c.primaryForeground }]}>New</Text>
            </LinearGradient>
          </Pressable>
        )}
      </View>

      <Animated.View style={{ opacity: filterAnim, maxHeight: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 260] }), overflow: "hidden" }}>
        {filtered.length > 0 && (
          <View style={[styles.summaryRow, { backgroundColor: c.card, borderColor: c.border }]}>
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={[styles.summaryAmt, { color: c.income }]}>+{fmt(totalIn)}</Text>
              <Text style={[styles.summaryLabel, { color: c.textMuted }]}>In</Text>
            </View>
            <View style={[styles.summaryDiv, { backgroundColor: c.border }]} />
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={[styles.summaryAmt, { color: c.expense }]}>-{fmt(totalOut)}</Text>
              <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Out</Text>
            </View>
            <View style={[styles.summaryDiv, { backgroundColor: c.border }]} />
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={[styles.summaryAmt, { color: totalIn - totalOut >= 0 ? c.income : c.expense }]}>
                {totalIn - totalOut >= 0 ? "+" : ""}{fmt(totalIn - totalOut)}
              </Text>
              <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Net</Text>
            </View>
          </View>
        )}

        <View style={[styles.searchBar, { backgroundColor: c.card, borderColor: c.border }]}>
          <Feather name="search" size={16} color={c.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: c.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by category or note..."
            placeholderTextColor={c.textMuted}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <Feather name="x" size={16} color={c.textMuted} />
            </Pressable>
          )}
        </View>

        <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.filterRow, { backgroundColor: c.background }]}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
        >
          {FILTER_OPTS.map((t) => {
            const active = typeFilter === t.value;
            const chipColor =
              t.value === "income" ? c.income :
              t.value === "expense" ? c.expense :
              t.value === "credit_sale" ? c.income :
              t.value === "transfer" ? c.transfer :
              t.value === "equb" ? c.equb :
              t.value === "loan" ? c.loan :
              c.primary;
            return (
              <Pressable
                key={t.value}
                onPress={() => setTypeFilter(t.value)}
                style={[
                  styles.filterChip,
                  { backgroundColor: c.card, borderColor: c.border },
                  active && { backgroundColor: chipColor + "22", borderColor: chipColor },
                ]}
              >
                <Text style={[
                  styles.filterChipText,
                  { color: c.text },
                  active && { color: chipColor, fontWeight: "700" as const },
                ]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>

      <SectionList
        sections={grouped}
        keyExtractor={(item) => item.tx.id}
        renderSectionHeader={({ section }) => (
          <View style={[styles.dateHeader, { backgroundColor: c.background }]}>
            <Text style={[styles.dateHeaderText, { color: c.textMuted }]}>{section.title}</Text>
            <View style={[styles.dateHeaderLine, { backgroundColor: c.border }]} />
          </View>
        )}
        renderItem={({ item }) => (
          <TxCard
            tx={item.tx}
            balanceAfter={item.balanceAfter}
            onPress={() => handleTxPress(item.tx)}
            c={c}
            styles={styles}
          />
        )}
        contentContainerStyle={{ paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom), paddingHorizontal: 16, paddingTop: 4 }}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        onScroll={onScrollList}
        scrollEventThrottle={16}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        SectionSeparatorComponent={() => <View style={{ height: 4 }} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="inbox" size={44} color={c.textMuted} />
            <Text style={[styles.emptyTitle, { color: c.text }]}>No transactions</Text>
            <Text style={[styles.emptyHint, { color: c.textMuted }]}>Adjust filters or add a new transaction</Text>
          </View>
        }
      />

      <AddTransactionModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onAdded={() => showToast("Transaction added")}
        initialType={addInitialType}
      />
      <TxDetailModal
        visible={!!selectedTx}
        tx={selectedTx}
        onClose={() => setSelectedTx(null)}
        onEdit={() => { setEditingTx(selectedTx); setSelectedTx(null); }}
        onDelete={() => selectedTx && handleDelete(selectedTx)}
      />
      <EditTransactionModal
        visible={!!editingTx}
        tx={editingTx}
        onClose={() => setEditingTx(null)}
        onSaved={() => showToast("Transaction updated")}
      />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 10 },
    pageTitle: { fontSize: 26, fontWeight: "800" as const },
    pageSub: { fontSize: 12, marginTop: 2 },
    addBtn: { borderRadius: 14, overflow: "hidden" },
    addBtnGrad: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, height: 40 },
    addBtnText: { fontSize: 14, fontWeight: "700" as const },
    summaryRow: { marginHorizontal: 16, marginBottom: 10, borderRadius: 14, padding: 14, borderWidth: 1, flexDirection: "row", alignItems: "center" },
    summaryAmt: { fontSize: 15, fontWeight: "700" as const },
    summaryLabel: { fontSize: 11, marginTop: 2 },
    summaryDiv: { width: 1, height: 32, marginHorizontal: 8 },
    searchBar: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, borderRadius: 12, paddingHorizontal: 14, height: 44, marginBottom: 4, borderWidth: 1 },
    searchInput: { flex: 1, fontSize: 14 },
    filterRow: { flexGrow: 0, flexShrink: 0 },
    filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, height: 38, justifyContent: "center" as const },
    filterChipText: { fontSize: 13, fontWeight: "500" as const },
    dateHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
    dateHeaderText: { fontSize: 12, fontWeight: "600" as const, letterSpacing: 0.3 },
    dateHeaderLine: { flex: 1, height: 1 },
    txCard: {
      flexDirection: "row", alignItems: "flex-start", gap: 12,
      borderRadius: 14, padding: 14, borderWidth: 1, overflow: "hidden",
    },
    txAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3, borderRadius: 2 },
    txIconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 1, marginLeft: 6 },
    txCategory: { fontSize: 14, fontWeight: "600" as const },
    txReason: { fontSize: 12, marginTop: 2 },
    txMeta: { fontSize: 11, marginTop: 2 },
    txBalance: { fontSize: 10, marginTop: 2, fontStyle: "italic" as const },
    txAmount: { fontSize: 15, fontWeight: "700" as const },
    txType: { fontSize: 10 },
    splitBadge: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
    splitBadgeText: { fontSize: 9, fontWeight: "700" as const },
    empty: { alignItems: "center", paddingVertical: 70, gap: 10 },
    emptyTitle: { fontSize: 16, fontWeight: "600" as const },
    emptyHint: { fontSize: 13 },
    overlay: { flex: 1, backgroundColor: "#00000088" },
    sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 0, maxHeight: "90%" },
    detailSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
    handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
    sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 18, fontWeight: "700" as const },
    label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
    hint: { fontSize: 11, color: c.textMuted, marginTop: -8, marginBottom: 12 },
    input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
    chipText: { fontSize: 13 },
    chipSub: { fontSize: 10, marginTop: 2 },
    typeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
    typeChip: { flex: 1, paddingVertical: 12, alignItems: "center", borderRadius: 12, borderWidth: 1, gap: 4, flexDirection: "row", justifyContent: "center" as const },
    typeChipText: { fontSize: 13, fontWeight: "600" as const },
    splitToggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, paddingBottom: 14, borderBottomWidth: 1 },
    toggle: { width: 42, height: 24, borderRadius: 12, borderWidth: 1, justifyContent: "center" as const },
    toggleKnob: { width: 18, height: 18, borderRadius: 9 },
    splitRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 8, gap: 8 },
    splitChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, backgroundColor: "transparent" },
    splitAmtInput: { width: 80, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, height: 36, fontSize: 14, textAlign: "right" as const, color: c.text },
    addSplitBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderStyle: "dashed" as const, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 8 },
    totalPreview: { borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    totalAmt: { fontSize: 20, fontWeight: "800" as const },
    saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
    saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
    saveBtnText: { fontSize: 16, fontWeight: "700" as const },
    infoBanner: { borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    infoBannerLabel: { fontSize: 11, marginBottom: 4 },
    infoBannerValue: { fontSize: 22, fontWeight: "800" as const },
    infoBannerIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    detailBanner: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, padding: 16, marginBottom: 4 },
    detailIconCircle: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    detailTypeLabel: { fontSize: 11, fontWeight: "700" as const, letterSpacing: 0.5, marginBottom: 2 },
    detailAmount: { fontSize: 26, fontWeight: "800" as const },
    detailCategory: { fontSize: 15, fontWeight: "600" as const, marginTop: 4 },
    detailMeta: { paddingTop: 12, borderTopWidth: 1, gap: 8, marginBottom: 8 },
    detailRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    detailRowLabel: { fontSize: 12, width: 60 },
    detailRowValue: { flex: 1, fontSize: 13, fontWeight: "500" as const, color: c.text },
    lockRow: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, borderWidth: 1, padding: 10, marginTop: 4 },
    lockText: { fontSize: 12, fontWeight: "600" as const },
    actionBtns: { flexDirection: "row", gap: 10, borderTopWidth: 1, paddingTop: 14, marginTop: 4 },
    actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center" as const, gap: 8, paddingVertical: 12, borderRadius: 12 },
    actionBtnText: { fontSize: 14, fontWeight: "600" as const },
    closeRow: { paddingTop: 14, borderTopWidth: 1, alignItems: "center" },
    closeRowText: { fontSize: 15, fontWeight: "600" as const },
  });
}
