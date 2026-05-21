import { useAuth } from "@/contexts/AuthContext";
import { useData, type Wallet, type WalletType } from "@/contexts/DataContext";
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
function fmtShort(n: number) { return n >= 1000 ? `ETB ${(n / 1000).toFixed(1)}K` : fmt(n); }

const WALLET_COLORS = ["#22C55E", "#3B82F6", "#A78BFA", "#F5A623", "#EF4444", "#06B6D4", "#EC4899"];
const WALLET_ICONS = ["dollar-sign", "credit-card", "smartphone", "zap", "briefcase", "archive", "box"];
const WALLET_TYPES: { label: string; value: WalletType }[] = [
  { label: "Cash", value: "cash" }, { label: "Bank", value: "bank" },
  { label: "Mobile Money", value: "mobile_money" }, { label: "Savings", value: "savings" },
];

function WalletCard({ wallet, onLongPress }: { wallet: Wallet; onLongPress: () => void }) {
  const { c } = useTheme();
  const { transactions } = useData();
  const recent = useMemo(() => transactions.filter((t) => t.walletId === wallet.id).slice(0, 3), [transactions, wallet.id]);
  return (
    <Pressable style={[styles.walletCard, { borderColor: wallet.color + "33" }]} onLongPress={onLongPress}>
      <LinearGradient colors={[wallet.color + "22", wallet.color + "0A"]} style={styles.walletGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={[styles.walletIconBg, { backgroundColor: wallet.color + "33" }]}>
            <Feather name={wallet.icon as "credit-card"} size={20} color={wallet.color} />
          </View>
          <View style={[styles.typeBadge, { backgroundColor: wallet.color + "22" }]}>
            <Text style={[styles.typeText, { color: wallet.color }]}>{wallet.type.replace("_", " ")}</Text>
          </View>
        </View>
        <Text style={[styles.walletName, { color: c.text }]}>{wallet.name}</Text>
        <Text style={[styles.walletBalance, { color: wallet.color }]}>{fmt(wallet.balance)}</Text>
        <View style={styles.txPreview}>
          {recent.map((t) => (
            <View key={t.id} style={styles.txDot}>
              <View style={[styles.txDotCircle, { backgroundColor: (t.type === "income" || t.type === "equb_payout") ? c.income : t.type === "transfer" ? c.transfer : c.expense }]} />
              <Text style={[styles.txDotAmount, { color: c.textSecondary }]} numberOfLines={1}>
                {(t.type === "income" || t.type === "equb_payout") ? "+" : t.type === "transfer" ? "↔" : "-"}{fmtShort(t.amount)}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function AddWalletModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { addWallet } = useData();
  const [name, setName] = useState(""); const [type, setType] = useState<WalletType>("cash"); const [colorIdx, setColorIdx] = useState(0); const [iconIdx, setIconIdx] = useState(0); const [initialBalance, setInitialBalance] = useState("");
  const handleSave = () => {
    if (!name.trim()) { Alert.alert("Name Required"); return; }
    addWallet({ name: name.trim(), type, balance: parseFloat(initialBalance) || 0, color: WALLET_COLORS[colorIdx], icon: WALLET_ICONS[iconIdx] });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setInitialBalance(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.overlay]} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Add Wallet</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Wallet Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={name} onChangeText={setName} placeholder="e.g. Savings Account" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Type</Text>
          <View style={styles.chipRow}>
            {WALLET_TYPES.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, type === t.value && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, type === t.value && { color: c.primary }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Initial Balance (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={initialBalance} onChangeText={setInitialBalance} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Color</Text>
          <View style={styles.colorRow}>
            {WALLET_COLORS.map((col, i) => (
              <Pressable key={col} onPress={() => setColorIdx(i)} style={[styles.colorDot, { backgroundColor: col }, colorIdx === i && styles.colorDotSelected]} />
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Icon</Text>
          <View style={styles.chipRow}>
            {WALLET_ICONS.map((icon, i) => (
              <Pressable key={icon} onPress={() => setIconIdx(i)}
                style={[styles.iconChip, { backgroundColor: c.cardElevated, borderColor: c.border }, iconIdx === i && { backgroundColor: WALLET_COLORS[colorIdx] + "33", borderColor: WALLET_COLORS[colorIdx] }]}>
                <Feather name={icon as "box"} size={18} color={iconIdx === i ? WALLET_COLORS[colorIdx] : c.textMuted} />
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: c.primaryForeground }]}>Add Wallet</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function TransferModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { wallets, addTransaction } = useData();
  const { user } = useAuth();
  const [fromId, setFromId] = useState(wallets[0]?.id ?? "");
  const [toId, setToId] = useState(wallets[1]?.id ?? "");
  const [amount, setAmount] = useState(""); const [reason, setReason] = useState("");
  const handleTransfer = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert("Invalid Amount"); return; }
    if (fromId === toId) { Alert.alert("Same Wallet", "Choose different wallets."); return; }
    const ok = addTransaction({ type: "transfer", amount: amt, walletId: fromId, toWalletId: toId, category: "Transfer", reason: reason || "Wallet transfer", date: new Date().toISOString(), createdBy: user?.name ?? "User" });
    if (!ok) { Alert.alert("Insufficient Balance"); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); setReason(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Transfer</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>From Wallet</Text>
          <View style={styles.chipRow}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setFromId(w.id)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, fromId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, fromId === w.id && { color: w.color }]}>{w.name}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>To Wallet</Text>
          <View style={styles.chipRow}>
            {wallets.filter((w) => w.id !== fromId).map((w) => (
              <Pressable key={w.id} onPress={() => setToId(w.id)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, toId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, toId === w.id && { color: w.color }]}>{w.name}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Note (optional)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={reason} onChangeText={setReason} placeholder="Reason..." placeholderTextColor={c.textMuted} />
          <Pressable onPress={handleTransfer} style={styles.saveBtn}>
            <LinearGradient colors={[c.transfer, "#2563EB"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: "#fff" }]}>Transfer</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function WalletsScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { wallets, getTotalBalance, deleteWallet } = useData();
  const { canDelete } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const total = getTotalBalance();

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.pageTitle, { color: c.text }]}>Wallets</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable onPress={() => setShowTransfer(true)} style={[styles.actionBtn, { backgroundColor: c.transferLight }]}>
            <Feather name="repeat" size={18} color={c.transfer} />
          </Pressable>
          <Pressable onPress={() => setShowAdd(true)} style={styles.addBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.addBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Feather name="plus" size={18} color={c.primaryForeground} />
            </LinearGradient>
          </Pressable>
        </View>
      </View>
      <View style={[styles.totalCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <Text style={[styles.totalLabel, { color: c.textSecondary }]}>Total Balance</Text>
        <Text style={[styles.totalAmount, { color: c.text }]}>{fmt(total)}</Text>
        <Text style={[styles.totalSub, { color: c.textMuted }]}>{wallets.length} wallet{wallets.length !== 1 ? "s" : ""}</Text>
      </View>
      <FlatList
        data={wallets}
        keyExtractor={(w) => w.id}
        renderItem={({ item }) => (
          <WalletCard wallet={item} onLongPress={() => {
            if (!canDelete()) return;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            Alert.alert("Delete Wallet", `Delete "${item.name}"?`, [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: () => deleteWallet(item.id) },
            ]);
          }} />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom), gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<View style={styles.empty}><Feather name="credit-card" size={40} color={c.textMuted} /><Text style={[styles.emptyText, { color: c.textMuted }]}>No wallets yet</Text></View>}
      />
      <AddWalletModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <TransferModal visible={showTransfer} onClose={() => setShowTransfer(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, paddingBottom: 12 },
  pageTitle: { fontSize: 24, fontWeight: "800" as const },
  actionBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  addBtn: { borderRadius: 14, overflow: "hidden" },
  addBtnGrad: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  totalCard: { marginHorizontal: 16, borderRadius: 16, padding: 20, borderWidth: 1, marginBottom: 16 },
  totalLabel: { fontSize: 13 },
  totalAmount: { fontSize: 28, fontWeight: "800" as const, marginVertical: 4 },
  totalSub: { fontSize: 12 },
  walletCard: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  walletGrad: { padding: 18 },
  walletIconBg: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  typeText: { fontSize: 11, fontWeight: "600" as const, textTransform: "capitalize" as const },
  walletName: { fontSize: 16, fontWeight: "700" as const, marginTop: 14 },
  walletBalance: { fontSize: 24, fontWeight: "800" as const, marginTop: 4 },
  txPreview: { flexDirection: "row", gap: 8, marginTop: 12, flexWrap: "wrap" as const },
  txDot: { flexDirection: "row", alignItems: "center", gap: 4 },
  txDotCircle: { width: 6, height: 6, borderRadius: 3 },
  txDotAmount: { fontSize: 11 },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  colorRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  colorDot: { width: 32, height: 32, borderRadius: 16 },
  colorDotSelected: { transform: [{ scale: 1.2 }], borderWidth: 3, borderColor: "#fff" },
  iconChip: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const },
});
