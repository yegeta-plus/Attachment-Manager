import { useAuth } from "@/contexts/AuthContext";
import { useData, type Transaction, type TransactionType } from "@/contexts/DataContext";
import colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const c = colors.dark;
function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }
function fmtDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const TX_TYPES: { label: string; value: TransactionType | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Income", value: "income" },
  { label: "Expense", value: "expense" },
  { label: "Transfer", value: "transfer" },
];

const CATEGORIES = ["Sales", "Service", "Rent", "Internet", "Salary", "Supplies", "Utilities", "Transport", "Food", "Other"];

function txColor(type: TransactionType) {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return c.income;
  if (type === "expense" || type === "equb_payment" || type === "loan_payment" || type === "recurring") return c.expense;
  return c.transfer;
}

function txSign(type: TransactionType) {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return "+";
  if (type === "transfer") return "↔";
  return "-";
}

function txIcon(type: TransactionType): "arrow-down-left" | "arrow-up-right" | "repeat" | "users" | "trending-down" {
  if (type === "income" || type === "equb_payout" || type === "loan_received") return "arrow-down-left";
  if (type === "transfer") return "repeat";
  if (type === "equb_payment") return "users";
  if (type === "loan_payment") return "trending-down";
  return "arrow-up-right";
}

function TxItem({ tx, onLongPress }: { tx: Transaction; onLongPress: () => void }) {
  const { getWallet } = useData();
  const wallet = getWallet(tx.walletId);
  const color = txColor(tx.type);
  return (
    <Pressable style={styles.txItem} onLongPress={onLongPress}>
      <View style={[styles.txIcon, { backgroundColor: color + "22" }]}>
        <Feather name={txIcon(tx.type)} size={16} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.txCategory} numberOfLines={1}>{tx.category}</Text>
        <Text style={styles.txReason} numberOfLines={1}>{tx.reason}</Text>
        <Text style={styles.txMeta}>{wallet?.name ?? "Unknown"} · {fmtDate(tx.date)}</Text>
      </View>
      <Text style={[styles.txAmount, { color }]}>
        {txSign(tx.type)}{fmt(tx.amount)}
      </Text>
    </Pressable>
  );
}

interface AddModalProps { visible: boolean; onClose: () => void; }
function AddTransactionModal({ visible, onClose }: AddModalProps) {
  const { wallets, addTransaction } = useData();
  const { user } = useAuth();
  const [type, setType] = useState<TransactionType>("income");
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id ?? "");
  const [category, setCategory] = useState("Sales");
  const [reason, setReason] = useState("");

  const typeOptions: { label: string; value: TransactionType; color: string }[] = [
    { label: "Income", value: "income", color: c.income },
    { label: "Expense", value: "expense", color: c.expense },
    { label: "Transfer", value: "transfer", color: c.transfer },
  ];

  const handleSave = () => {
    const amt = parseFloat(amount.replace(/,/g, ""));
    if (!amt || amt <= 0) { Alert.alert("Invalid Amount", "Enter a valid amount."); return; }
    if (!walletId) { Alert.alert("Select Wallet", "Choose a wallet."); return; }
    const success = addTransaction({
      type, amount: amt,
      walletId,
      toWalletId: type === "transfer" ? toWalletId : undefined,
      category, reason: reason || category,
      date: new Date().toISOString(),
      createdBy: user?.name ?? "User",
    });
    if (!success) {
      Alert.alert("Insufficient Balance", "The selected wallet doesn't have enough balance.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setReason(""); onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <Text style={styles.modalTitle}>Add Transaction</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Type */}
          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.typeRow}>
            {typeOptions.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.typeChip, type === t.value && { backgroundColor: t.color + "33", borderColor: t.color }]}>
                <Text style={[styles.typeChipText, type === t.value && { color: t.color }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          {/* Amount */}
          <Text style={styles.fieldLabel}>Amount (ETB)</Text>
          <TextInput style={styles.fieldInput} value={amount} onChangeText={setAmount}
            keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          {/* Wallet */}
          <Text style={styles.fieldLabel}>From Wallet</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {wallets.map((w) => (
                <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                  style={[styles.walletChip, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                  <Text style={[styles.walletChipText, walletId === w.id && { color: w.color }]}>{w.name}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          {type === "transfer" && (
            <>
              <Text style={styles.fieldLabel}>To Wallet</Text>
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
          {/* Category */}
          <Text style={styles.fieldLabel}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {CATEGORIES.map((cat) => (
                <Pressable key={cat} onPress={() => setCategory(cat)}
                  style={[styles.walletChip, category === cat && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                  <Text style={[styles.walletChipText, category === cat && { color: c.primary }]}>{cat}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          {/* Note */}
          <Text style={styles.fieldLabel}>Note (optional)</Text>
          <TextInput style={styles.fieldInput} value={reason} onChangeText={setReason}
            placeholder="Description..." placeholderTextColor={c.textMuted} />
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={["#00D4AA", "#00A884"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Save Transaction</Text>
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
  const { transactions, deleteTransaction } = useData();
  const { canDelete } = useAuth();
  const [filter, setFilter] = useState<TransactionType | "all">("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const filtered = useMemo(() => {
    let list = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    if (filter !== "all") {
      list = list.filter((t) => {
        if (filter === "income") return t.type === "income" || t.type === "equb_payout" || t.type === "loan_received";
        if (filter === "expense") return t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring";
        return t.type === filter;
      });
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((t) => t.category.toLowerCase().includes(q) || t.reason.toLowerCase().includes(q));
    }
    return list;
  }, [transactions, filter, search]);

  const handleLongPress = (tx: Transaction) => {
    if (!canDelete()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Delete Transaction", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTransaction(tx.id) },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <Text style={styles.pageTitle}>Transactions</Text>
        <Pressable onPress={() => setShowAdd(true)} style={styles.addBtn}>
          <LinearGradient colors={["#00D4AA", "#00A884"]} style={styles.addBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Feather name="plus" size={18} color="#0A0E1A" />
          </LinearGradient>
        </Pressable>
      </View>
      {/* Search */}
      <View style={styles.searchBar}>
        <Feather name="search" size={16} color={c.textMuted} style={{ marginRight: 8 }} />
        <TextInput style={styles.searchInput} value={search} onChangeText={setSearch}
          placeholder="Search transactions..." placeholderTextColor={c.textMuted} />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}><Feather name="x" size={16} color={c.textMuted} /></Pressable>
        )}
      </View>
      {/* Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {TX_TYPES.map((t) => (
          <Pressable key={t.value} onPress={() => setFilter(t.value)}
            style={[styles.filterChip, filter === t.value && styles.filterChipActive]}>
            <Text style={[styles.filterChipText, filter === t.value && styles.filterChipTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TxItem tx={item} onLongPress={() => handleLongPress(item)} />}
        contentContainerStyle={{ paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom), paddingHorizontal: 16 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="inbox" size={40} color={c.textMuted} />
            <Text style={styles.emptyText}>No transactions yet</Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      />
      <AddTransactionModal visible={showAdd} onClose={() => setShowAdd(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, paddingBottom: 12 },
  pageTitle: { fontSize: 24, fontWeight: "800" as const, color: c.text },
  addBtn: { borderRadius: 14, overflow: "hidden" },
  addBtnGrad: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: c.card, marginHorizontal: 16, borderRadius: 12, paddingHorizontal: 14, height: 44, marginBottom: 12, borderWidth: 1, borderColor: c.border },
  searchInput: { flex: 1, fontSize: 14, color: c.text },
  filterRow: { marginBottom: 12 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.card, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  filterChipActive: { backgroundColor: c.primaryLight, borderColor: c.primary },
  filterChipText: { fontSize: 13, color: c.textSecondary },
  filterChipTextActive: { color: c.primary, fontWeight: "600" as const },
  txItem: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border },
  txIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  txCategory: { fontSize: 14, fontWeight: "600" as const, color: c.text },
  txReason: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
  txMeta: { fontSize: 11, color: c.textMuted, marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: "700" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
  modalOverlay: { flex: 1, backgroundColor: "#00000088" },
  modalSheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 0, maxHeight: "90%" },
  modalHandle: { width: 40, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
  fieldLabel: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
  fieldInput: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
  typeRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  typeChip: { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: c.cardElevated, borderRadius: 12, borderWidth: 1, borderColor: c.border },
  typeChipText: { fontSize: 13, color: c.textSecondary, fontWeight: "600" as const },
  walletChip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  walletChipText: { fontSize: 13, color: c.textSecondary },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#0A0E1A" },
});
