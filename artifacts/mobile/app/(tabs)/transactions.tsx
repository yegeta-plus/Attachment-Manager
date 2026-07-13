import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type Transaction, type TransactionType, type TxSplit } from "@/contexts/DataContext";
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
function fmtDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }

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
  { label: "Transfer", value: "transfer" },
  { label: "Equb", value: "equb" },
  { label: "Loan", value: "loan" },
];

const TX_LABELS: Record<TransactionType, string> = {
  income: "Income", expense: "Expense", transfer: "Transfer",
  equb_payment: "Equb Payment", equb_payout: "Equb Payout",
  loan_payment: "Loan Payment", loan_received: "Loan Received",
  recurring: "Recurring",
};

function txColor(type: TransactionType, c: ThemeColors) {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return c.income;
  if (type === "transfer") return c.transfer;
  return c.expense;
}
function txSign(type: TransactionType) {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return "+";
  if (type === "transfer") return "↔";
  return "-";
}
function txIcon(type: TransactionType): "arrow-down-left" | "arrow-up-right" | "repeat" | "users" | "trending-down" | "credit-card" {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return "arrow-down-left";
  if (type === "transfer") return "repeat";
  if (type === "equb_payment") return "users";
  if (type === "loan_payment") return "trending-down";
  if (type === "recurring") return "credit-card";
  return "arrow-up-right";
}
function txEffect(type: TransactionType, amount: number): number {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return amount;
  if (type === "transfer") return 0;
  return -amount;
}

function TxItem({ tx, balanceAfter, onPress }: { tx: Transaction; balanceAfter: number; onPress: () => void }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { getWallet } = useData();
  const wallet = getWallet(tx.walletId);
  const color = txColor(tx.type, c);
  const canEdit = within14Days(tx.date);
  return (
    <Pressable style={({ pressed }) => [styles.txItem, pressed && { opacity: 0.75 }]} onPress={onPress}>
      <View style={[styles.txIcon, { backgroundColor: color + "22" }]}>
        <Feather name={txIcon(tx.type)} size={16} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={styles.txCategory} numberOfLines={1}>{tx.category}</Text>
          {tx.splits && tx.splits.length > 0 && (
            <View style={[styles.splitBadge, { backgroundColor: c.primaryLight }]}>
              <Feather name="layers" size={9} color={c.primary} />
              <Text style={[styles.splitBadgeText, { color: c.primary }]}>split</Text>
            </View>
          )}
        </View>
        <Text style={styles.txReason} numberOfLines={1}>{tx.reason}</Text>
        <Text style={styles.txMeta}>
          {wallet?.name ?? "Unknown"} · {formatEthiopianShort(tx.date)}
          {!canEdit && <Text style={{ color: c.textMuted }}> · locked</Text>}
        </Text>
        <Text style={[styles.txBalance, { color: c.textMuted }]}>After: {fmt(balanceAfter)}</Text>
      </View>
      <Text style={[styles.txAmount, { color }]}>{txSign(tx.type)}{fmt(tx.amount)}</Text>
    </Pressable>
  );
}

function EditTransactionModal({ visible, tx, onClose }: { visible: boolean; tx: Transaction | null; onClose: () => void }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { updateTransaction, categories } = useData();
  const { user } = useAuth();
  const [category, setCategory] = useState(tx?.category ?? "");
  const [reason, setReason] = useState(tx?.reason ?? "");
  const [txDate, setTxDate] = useState(tx?.date?.slice(0, 10) ?? todayISO());

  React.useEffect(() => {
    if (tx) { setCategory(tx.category); setReason(tx.reason); setTxDate(tx.date.slice(0, 10)); }
  }, [tx]);

  if (!tx) return null;

  const handleSave = () => {
    if (!txDate.trim()) { Alert.alert("Date required"); return; }
    const d = new Date(txDate);
    if (isNaN(d.getTime())) { Alert.alert("Invalid date", "Use YYYY-MM-DD format."); return; }
    if (!within14Days(txDate)) { Alert.alert("Date too old", "Only within 14 days allowed."); return; }
    updateTransaction(tx.id, { category, reason, date: d.toISOString(), editedBy: user?.name });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Edit Transaction</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.infoBanner, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
            <Text style={[styles.infoBannerLabel, { color: c.textMuted }]}>Amount (read-only)</Text>
            <Text style={[styles.infoBannerValue, { color: txColor(tx.type, c) }]}>{txSign(tx.type)}{fmt(tx.amount)}</Text>
          </View>
          <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            value={txDate}
            onChangeText={setTxDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={c.textMuted}
          />
          <Text style={styles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {categories.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.walletChip, category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.walletChipText, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <Text style={styles.label}>Note / Reason</Text>
          <TextInput
            style={styles.input}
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

function TxActionModal({ visible, tx, onClose, onEdit, onDelete }: {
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
      <View style={[styles.actionSheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={[styles.txDetailBanner, { backgroundColor: color + "15" }]}>
          <Text style={[styles.txDetailType, { color }]}>{TX_LABELS[tx.type]}</Text>
          <Text style={[styles.txDetailAmount, { color }]}>{txSign(tx.type)}{fmt(tx.amount)}</Text>
          <Text style={[styles.txDetailCategory, { color: c.text }]}>{tx.category}</Text>
          <Text style={[styles.txDetailReason, { color: c.textSecondary }]}>{tx.reason}</Text>
          <Text style={[styles.txDetailMeta, { color: c.textMuted }]}>{wallet?.name ?? "?"} · {new Date(tx.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</Text>
          {tx.splits && tx.splits.length > 0 && (
            <Text style={[styles.txDetailMeta, { color: c.primary }]}>Split across {tx.splits.length} wallets</Text>
          )}
          {tx.editedBy && <Text style={[styles.txDetailMeta, { color: c.textMuted }]}>Edited by {tx.editedBy}</Text>}
          {!editable && <Text style={[styles.txDetailMeta, { color: c.expense }]}>Locked — beyond 14-day edit window</Text>}
        </View>
        {canEdit() && editable && (
          <Pressable style={[styles.actionRow, { borderBottomColor: c.border }]} onPress={onEdit}>
            <Feather name="edit-2" size={16} color={c.primary} />
            <Text style={[styles.actionRowText, { color: c.primary }]}>Edit Transaction</Text>
          </Pressable>
        )}
        {canDelete() && editable && (
          <Pressable style={[styles.actionRow, { borderBottomColor: c.border }]} onPress={onDelete}>
            <Feather name="trash-2" size={16} color={c.expense} />
            <Text style={[styles.actionRowText, { color: c.expense }]}>Delete Transaction</Text>
          </Pressable>
        )}
        <Pressable style={styles.actionRow} onPress={onClose}>
          <Feather name="x" size={16} color={c.textSecondary} />
          <Text style={[styles.actionRowText, { color: c.textSecondary }]}>Close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function AddTransactionModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { wallets, addTransaction, categories } = useData();
  const { user } = useAuth();
  const [type, setType] = useState<TransactionType>("income");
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

  const typeOptions: { label: string; value: TransactionType; color: string }[] = [
    { label: "Income", value: "income", color: c.income },
    { label: "Expense", value: "expense", color: c.expense },
    { label: "Transfer", value: "transfer", color: c.transfer },
  ];

  const splitTotal = splits.reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
  const totalAmt = splitMode ? splitTotal : parseFloat(amount.replace(/,/g, "")) || 0;

  const handleSave = () => {
    const d = new Date(txDate);
    if (isNaN(d.getTime())) { Alert.alert("Invalid date", "Use YYYY-MM-DD format."); return; }
    if (!within14Days(txDate)) { Alert.alert("Date too old", "Only within last 14 days allowed."); return; }

    if (splitMode) {
      const validSplits: TxSplit[] = splits
        .map((s) => ({ walletId: s.walletId, amount: parseFloat(s.amount) || 0 }))
        .filter((s) => s.amount > 0);
      if (validSplits.length === 0) { Alert.alert("Enter amounts for splits"); return; }
      const ok = addTransaction({
        type, amount: splitTotal, walletId: validSplits[0].walletId, splits: validSplits,
        category, reason: reason || category, date: d.toISOString(), createdBy: user?.name ?? "User",
      });
      if (!ok) { Alert.alert("Insufficient Balance", "One or more wallets don't have enough balance."); return; }
    } else {
      if (!totalAmt || totalAmt <= 0) { Alert.alert("Invalid Amount"); return; }
      if (!walletId) { Alert.alert("Select Wallet"); return; }
      const ok = addTransaction({
        type, amount: totalAmt, walletId,
        toWalletId: type === "transfer" ? toWalletId : undefined,
        category, reason: reason || category,
        date: d.toISOString(), createdBy: user?.name ?? "User",
      });
      if (!ok) { Alert.alert("Insufficient Balance", "The wallet doesn't have enough balance."); return; }
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setReason(""); setSplitMode(false); onClose();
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
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Add Transaction</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Type</Text>
          <View style={styles.typeRow}>
            {typeOptions.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.typeChip, type === t.value && { backgroundColor: t.color + "33", borderColor: t.color }]}>
                <Text style={[styles.typeChipText, type === t.value && { color: t.color }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
          <TextInput style={styles.input} value={txDate} onChangeText={setTxDate} placeholder={todayISO()} placeholderTextColor={c.textMuted} />
          <Text style={[styles.hint, { color: c.textMuted }]}>Within last 14 days only</Text>

          {type !== "transfer" && (
            <View style={[styles.splitToggleRow, { borderColor: c.border }]}>
              <Text style={[styles.label, { marginBottom: 0 }]}>Split across wallets</Text>
              <Pressable onPress={() => setSplitMode((v) => !v)}
                style={[styles.toggle, { backgroundColor: splitMode ? c.primary : c.cardElevated, borderColor: c.border }]}>
                <View style={[styles.toggleKnob, { backgroundColor: "#fff", transform: [{ translateX: splitMode ? 18 : 2 }] }]} />
              </Pressable>
            </View>
          )}

          {!splitMode && (
            <>
              <Text style={styles.label}>Amount (ETB)</Text>
              <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />

              <Text style={styles.label}>{type === "transfer" ? "From Wallet" : "Wallet"}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {wallets.map((w) => (
                    <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                      style={[styles.walletChip, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                      <Text style={[styles.walletChipText, walletId === w.id && { color: w.color }]}>{w.name}</Text>
                      <Text style={[styles.walletChipSub, { color: c.textMuted }]}>{fmt(w.balance)}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              {type === "transfer" && (
                <>
                  <Text style={styles.label}>To Wallet</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {wallets.filter((w) => w.id !== walletId).map((w) => (
                        <Pressable key={w.id} onPress={() => setToWalletId(w.id)}
                          style={[styles.walletChip, toWalletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                          <Text style={[styles.walletChipText, toWalletId === w.id && { color: w.color }]}>{w.name}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                </>
              )}
            </>
          )}

          {splitMode && (
            <View style={{ marginBottom: 16 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={styles.label}>Split Amounts</Text>
                <Text style={[styles.hint, { color: c.textSecondary }]}>Total: {fmt(splitTotal)}</Text>
              </View>
              {splits.map((s, i) => (
                <View key={i} style={[styles.splitRow, { borderColor: c.border, backgroundColor: c.cardElevated }]}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {wallets.map((w) => (
                        <Pressable key={w.id} onPress={() => updateSplitWallet(i, w.id)}
                          style={[styles.splitWalletChip, { borderColor: c.border }, s.walletId === w.id && { backgroundColor: w.color + "22", borderColor: w.color }]}>
                          <Text style={[styles.walletChipText, { color: s.walletId === w.id ? w.color : c.textSecondary, fontSize: 12 }]}>{w.name}</Text>
                          <Text style={[styles.walletChipSub, { color: c.textMuted }]}>{fmt(w.balance)}</Text>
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
                <Text style={[styles.walletChipText, { color: c.primary }]}>Add wallet</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {categories.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.walletChip, category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.walletChipText, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          <Text style={styles.label}>Note (optional)</Text>
          <TextInput style={styles.input} value={reason} onChangeText={setReason} placeholder="Description..." placeholderTextColor={c.textMuted} />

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
  const [typeFilter, setTypeFilter] = useState<FilterType>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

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

  const handleTxPress = (tx: Transaction) => {
    Haptics.selectionAsync();
    setSelectedTx(tx);
  };

  const handleDelete = (tx: Transaction) => {
    setSelectedTx(null);
    Alert.alert("Delete Transaction", `Remove this ${TX_LABELS[tx.type]} of ${fmt(tx.amount)}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { deleteTransaction(tx.id); } },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <Text style={styles.pageTitle}>Transactions</Text>
        {canManageFinancials() && (
          <Pressable onPress={() => setShowAdd(true)} style={styles.addBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.addBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Feather name="plus" size={18} color={c.primaryForeground} />
            </LinearGradient>
          </Pressable>
        )}
      </View>

      <View style={styles.searchBar}>
        <Feather name="search" size={16} color={c.textMuted} style={{ marginRight: 8 }} />
        <TextInput style={[styles.searchInput, { color: c.text }]} value={search} onChangeText={setSearch} placeholder="Search transactions..." placeholderTextColor={c.textMuted} />
        {search.length > 0 && <Pressable onPress={() => setSearch("")}><Feather name="x" size={16} color={c.textMuted} /></Pressable>}
      </View>

      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
        {FILTER_OPTS.map((t) => (
          <Pressable key={t.value} onPress={() => setTypeFilter(t.value)}
            style={[styles.filterChip, typeFilter === t.value && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
            <Text style={[styles.filterChipText, typeFilter === t.value && { color: c.primary, fontWeight: "600" }]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(t) => t.id}
        renderItem={({ item, index }) => (
          <TxItem tx={item} balanceAfter={runningBalances[index] ?? 0} onPress={() => handleTxPress(item)} />
        )}
        contentContainerStyle={{ paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom), paddingHorizontal: 16 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="inbox" size={40} color={c.textMuted} />
            <Text style={styles.emptyText}>No transactions found</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      />

      <AddTransactionModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <TxActionModal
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
      />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, paddingBottom: 12 },
    pageTitle: { fontSize: 24, fontWeight: "800" as const, color: c.text },
    addBtn: { borderRadius: 14, overflow: "hidden" },
    addBtnGrad: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: c.card, marginHorizontal: 16, borderRadius: 12, paddingHorizontal: 14, height: 44, marginBottom: 4, borderWidth: 1, borderColor: c.border },
    searchInput: { flex: 1, fontSize: 14 },
    filterRow: { maxHeight: 52 },
    filterChip: { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: c.card, borderRadius: 20, borderWidth: 1, borderColor: c.border, height: 36, justifyContent: "center" as const },
    filterChipText: { fontSize: 13, color: c.textSecondary },
    txItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border },
    txIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 2 },
    txCategory: { fontSize: 14, fontWeight: "600" as const, color: c.text },
    txReason: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
    txMeta: { fontSize: 11, color: c.textMuted, marginTop: 2 },
    txBalance: { fontSize: 10, marginTop: 3, fontStyle: "italic" as const },
    txAmount: { fontSize: 14, fontWeight: "700" as const, marginTop: 2 },
    splitBadge: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
    splitBadgeText: { fontSize: 9, fontWeight: "700" as const },
    empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
    emptyText: { fontSize: 15, color: c.textMuted },
    overlay: { flex: 1, backgroundColor: "#00000088" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 0, maxHeight: "90%" },
    actionSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
    handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
    sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
    label: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
    hint: { fontSize: 11, color: c.textMuted, marginTop: -12, marginBottom: 12 },
    input: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
    infoBanner: { borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1 },
    infoBannerLabel: { fontSize: 11 },
    infoBannerValue: { fontSize: 18, fontWeight: "700" as const, marginTop: 2 },
    typeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
    typeChip: { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: c.cardElevated, borderRadius: 12, borderWidth: 1, borderColor: c.border },
    typeChipText: { fontSize: 13, color: c.textSecondary, fontWeight: "600" as const },
    walletChip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
    walletChipText: { fontSize: 13, color: c.textSecondary },
    walletChipSub: { fontSize: 10, marginTop: 2 },
    splitToggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16, paddingBottom: 14, borderBottomWidth: 1 },
    toggle: { width: 42, height: 24, borderRadius: 12, borderWidth: 1, justifyContent: "center" as const },
    toggleKnob: { width: 18, height: 18, borderRadius: 9 },
    splitRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 8, gap: 8 },
    splitWalletChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, backgroundColor: "transparent" },
    splitAmtInput: { width: 80, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, height: 36, fontSize: 14, textAlign: "right" as const },
    addSplitBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderStyle: "dashed" as const, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginBottom: 8 },
    totalPreview: { borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    totalAmt: { fontSize: 18, fontWeight: "800" as const },
    saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
    saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
    saveBtnText: { fontSize: 16, fontWeight: "700" as const },
    txDetailBanner: { borderRadius: 16, padding: 16, marginBottom: 16, gap: 4 },
    txDetailType: { fontSize: 11, fontWeight: "700" as const, letterSpacing: 0.5 },
    txDetailAmount: { fontSize: 24, fontWeight: "800" as const, marginTop: 4 },
    txDetailCategory: { fontSize: 15, fontWeight: "600" as const, marginTop: 4 },
    txDetailReason: { fontSize: 13 },
    txDetailMeta: { fontSize: 11, marginTop: 4 },
    actionRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderBottomWidth: 1 },
    actionRowText: { fontSize: 15, fontWeight: "600" as const },
  });
}
