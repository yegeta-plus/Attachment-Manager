import { useAuth } from "@/contexts/AuthContext";
import { useData, type Equb, type EqubInterval } from "@/contexts/DataContext";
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

const INTERVALS: { label: string; value: EqubInterval }[] = [
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
  { label: "Every 10 Days", value: "every_10_days" },
  { label: "Every 15 Days", value: "every_15_days" },
];

function EqubCard({ equb, onPay }: { equb: Equb; onPay: () => void }) {
  const netPool = (equb.members - 1) * equb.contribution;
  const progress = Math.min(equb.currentRound / equb.members, 1);
  return (
    <View style={[styles.equbCard, { borderColor: c.equb + "44" }]}>
      <LinearGradient colors={[c.equb + "22", c.equb + "08"]} style={styles.equbGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <Text style={styles.equbName}>{equb.name}</Text>
            <Text style={styles.equbSub}>{equb.members} members · {equb.interval.replace("_", " ")}</Text>
          </View>
          <View style={[styles.roundBadge, { backgroundColor: c.equb + "33" }]}>
            <Text style={[styles.roundText, { color: c.equb }]}>Round {equb.currentRound}/{equb.members}</Text>
          </View>
        </View>
        <View style={styles.equbStats}>
          <View>
            <Text style={styles.statLabel}>Contribution</Text>
            <Text style={[styles.statValue, { color: c.equb }]}>{fmt(equb.contribution)}</Text>
          </View>
          <View>
            <Text style={styles.statLabel}>Net Pool</Text>
            <Text style={[styles.statValue, { color: c.accent }]}>{fmt(netPool)}</Text>
          </View>
          <View>
            <Text style={styles.statLabel}>Since</Text>
            <Text style={styles.statValue}>{fmtDate(equb.startDate)}</Text>
          </View>
        </View>
        {/* Progress Bar */}
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` as `${number}%`, backgroundColor: c.equb }]} />
        </View>
        <Text style={styles.progressLabel}>{Math.round(progress * 100)}% complete</Text>
        {equb.active && equb.currentRound <= equb.members && (
          <Pressable onPress={onPay} style={styles.payBtn}>
            <Text style={[styles.payBtnText, { color: c.equb }]}>Pay Round {equb.currentRound}</Text>
            <Feather name="arrow-right" size={14} color={c.equb} />
          </Pressable>
        )}
      </LinearGradient>
    </View>
  );
}

function PayRoundModal({ visible, equb, onClose }: { visible: boolean; equb: Equb | null; onClose: () => void }) {
  const { wallets, payEqubRound } = useData();
  const { user } = useAuth();
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [won, setWon] = useState<boolean | null>(null);
  const [payoutWalletId, setPayoutWalletId] = useState(wallets[0]?.id ?? "");

  if (!equb) return null;

  const handlePay = () => {
    if (!walletId) return;
    if (won === null) { Alert.alert("Select Status", "Are you winning this round?"); return; }
    const ok = payEqubRound(equb.id, walletId, won, won ? payoutWalletId : undefined, user?.name);
    if (!ok) { Alert.alert("Insufficient Balance", `You need ${fmt(equb.contribution)} in the selected wallet.`); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setWon(null); onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <Text style={styles.sheetTitle}>Pay Round {equb.currentRound}</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.amountPreview, { backgroundColor: c.equb + "22" }]}>
            <Text style={styles.amountPreviewLabel}>Contribution Amount</Text>
            <Text style={[styles.amountPreviewValue, { color: c.equb }]}>{fmt(equb.contribution)}</Text>
          </View>
          <Text style={styles.label}>Pay from Wallet</Text>
          <View style={styles.chipRow}>
            {wallets.map((w) => (
              <Pressable key={w.id} onPress={() => setWalletId(w.id)}
                style={[styles.chip, walletId === w.id && { backgroundColor: w.color + "33", borderColor: w.color }]}>
                <Text style={[styles.chipText, walletId === w.id && { color: w.color }]}>{w.name}</Text>
                <Text style={[styles.chipSub, walletId === w.id && { color: w.color + "AA" }]}>{fmt(w.balance)}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Are you winning this round?</Text>
          <View style={styles.chipRow}>
            {([true, false] as const).map((v) => (
              <Pressable key={String(v)} onPress={() => setWon(v)}
                style={[styles.chip, won === v && { backgroundColor: v ? c.incomeLight : c.expenseLight, borderColor: v ? c.income : c.expense }]}>
                <Text style={[styles.chipText, won === v && { color: v ? c.income : c.expense }]}>{v ? "Yes — Winning!" : "No"}</Text>
              </Pressable>
            ))}
          </View>
          {won === true && (
            <>
              <Text style={styles.label}>Receive payout into</Text>
              <View style={styles.chipRow}>
                {wallets.map((w) => (
                  <Pressable key={w.id} onPress={() => setPayoutWalletId(w.id)}
                    style={[styles.chip, payoutWalletId === w.id && { backgroundColor: c.incomeLight, borderColor: c.income }]}>
                    <Text style={[styles.chipText, payoutWalletId === w.id && { color: c.income }]}>{w.name}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={[styles.amountPreview, { backgroundColor: c.incomeLight }]}>
                <Text style={styles.amountPreviewLabel}>Net Pool (you receive)</Text>
                <Text style={[styles.amountPreviewValue, { color: c.income }]}>{fmt((equb.members - 1) * equb.contribution)}</Text>
              </View>
            </>
          )}
          <Pressable onPress={handlePay} style={styles.saveBtn}>
            <LinearGradient colors={[c.equb, "#7C3AED"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Confirm Payment</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddEqubModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { addEqub } = useData();
  const [name, setName] = useState(""); const [members, setMembers] = useState(""); const [contribution, setContribution] = useState(""); const [interval, setInterval] = useState<EqubInterval>("monthly");
  const handleSave = () => {
    if (!name.trim() || !members || !contribution) { Alert.alert("Fill all fields"); return; }
    addEqub({ name, members: parseInt(members), contribution: parseFloat(contribution), startDate: new Date().toISOString(), interval, active: true });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setMembers(""); setContribution(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <Text style={styles.sheetTitle}>New Equb</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Equb Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Monthly Savings Equb" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Number of Members</Text>
          <TextInput style={styles.input} value={members} onChangeText={setMembers} keyboardType="number-pad" placeholder="5" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Contribution per Round (ETB)</Text>
          <TextInput style={styles.input} value={contribution} onChangeText={setContribution} keyboardType="decimal-pad" placeholder="5000" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Interval</Text>
          <View style={styles.chipRow}>
            {INTERVALS.map((inv) => (
              <Pressable key={inv.value} onPress={() => setInterval(inv.value)}
                style={[styles.chip, interval === inv.value && { backgroundColor: c.equbLight, borderColor: c.equb }]}>
                <Text style={[styles.chipText, interval === inv.value && { color: c.equb }]}>{inv.label}</Text>
              </Pressable>
            ))}
          </View>
          {members && contribution && (
            <View style={[styles.amountPreview, { backgroundColor: c.equbLight }]}>
              <Text style={styles.amountPreviewLabel}>Net Pool (you receive when winning)</Text>
              <Text style={[styles.amountPreviewValue, { color: c.equb }]}>
                {fmt((parseInt(members) - 1) * parseFloat(contribution) || 0)}
              </Text>
            </View>
          )}
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.equb, "#7C3AED"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Create Equb</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function EqubScreen() {
  const insets = useSafeAreaInsets();
  const { equbs } = useData();
  const [showAdd, setShowAdd] = useState(false);
  const [payingEqub, setPayingEqub] = useState<Equb | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <Text style={styles.pageTitle}>Equb</Text>
        <Pressable onPress={() => setShowAdd(true)} style={styles.addBtn}>
          <LinearGradient colors={[c.equb, "#7C3AED"]} style={styles.addBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Feather name="plus" size={18} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>
      <FlatList
        data={equbs}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => <EqubCard equb={item} onPay={() => setPayingEqub(item)} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom), gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<View style={styles.empty}><Feather name="users" size={40} color={c.textMuted} /><Text style={styles.emptyText}>No Equbs yet</Text></View>}
      />
      <AddEqubModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <PayRoundModal visible={!!payingEqub} equb={payingEqub} onClose={() => setPayingEqub(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, paddingBottom: 12 },
  pageTitle: { fontSize: 24, fontWeight: "800" as const, color: c.text },
  addBtn: { borderRadius: 14, overflow: "hidden" },
  addBtnGrad: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  equbCard: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  equbGrad: { padding: 18 },
  equbName: { fontSize: 17, fontWeight: "700" as const, color: c.text },
  equbSub: { fontSize: 13, color: c.textSecondary, marginTop: 2 },
  roundBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  roundText: { fontSize: 12, fontWeight: "600" as const },
  equbStats: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.equb + "22" },
  statLabel: { fontSize: 11, color: c.textMuted, marginBottom: 4 },
  statValue: { fontSize: 14, fontWeight: "700" as const, color: c.text },
  progressBar: { height: 6, backgroundColor: c.equb + "22", borderRadius: 3, marginTop: 14, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressLabel: { fontSize: 11, color: c.textMuted, marginTop: 4 },
  payBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.equb + "22" },
  payBtnText: { fontSize: 14, fontWeight: "600" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
  handle: { width: 40, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
  label: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
  input: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  chipText: { fontSize: 13, color: c.textSecondary },
  chipSub: { fontSize: 10, color: c.textMuted, marginTop: 1 },
  amountPreview: { borderRadius: 12, padding: 16, marginBottom: 16 },
  amountPreviewLabel: { fontSize: 12, color: c.textSecondary },
  amountPreviewValue: { fontSize: 20, fontWeight: "800" as const, marginTop: 4 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#fff" },
});
