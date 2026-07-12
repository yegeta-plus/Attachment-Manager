import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type Equb, type EqubInterval } from "@/contexts/DataContext";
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
function fmtDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }

const INTERVALS: { label: string; value: EqubInterval }[] = [
  { label: "Weekly", value: "weekly" }, { label: "Monthly", value: "monthly" },
  { label: "Every 10 Days", value: "every_10_days" }, { label: "Every 15 Days", value: "every_15_days" },
];

function EqubCard({ equb, onPay }: { equb: Equb; onPay: () => void }) {
  const { c } = useTheme();
  const { getEqubEndDate } = useData();
  const progress = Math.min(equb.currentRound / equb.members, 1);
  const netPool = (equb.members - 1) * equb.contribution;
  const endDate = getEqubEndDate(equb);
  return (
    <View style={[styles.equbCard, { borderColor: c.equb + "44" }]}>
      <LinearGradient colors={[c.equb + "22", c.equb + "08"]} style={styles.equbGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <Text style={[styles.equbName, { color: c.text }]}>{equb.name}</Text>
            <Text style={[styles.equbSub, { color: c.textSecondary }]}>{equb.members} members · {equb.interval.replace(/_/g, " ")}</Text>
          </View>
          <View style={[styles.roundBadge, { backgroundColor: c.equb + "33" }]}>
            <Text style={[styles.roundText, { color: c.equb }]}>Round {equb.currentRound}/{equb.members}</Text>
          </View>
        </View>
        <View style={[styles.equbStats, { borderTopColor: c.equb + "22" }]}>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Contribution</Text><Text style={[styles.statValue, { color: c.equb }]}>{fmt(equb.contribution)}</Text></View>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Net Pool</Text><Text style={[styles.statValue, { color: c.accent }]}>{fmt(netPool)}</Text></View>
          <View><Text style={[styles.statLabel, { color: c.textMuted }]}>Ends</Text><Text style={[styles.statValue, { color: c.text, fontSize: 12 }]}>{formatEthiopianShort(endDate)}</Text></View>
        </View>
        <View style={[styles.progressBar, { backgroundColor: c.equb + "22" }]}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` as `${number}%`, backgroundColor: c.equb }]} />
        </View>
        <Text style={[styles.progressLabel, { color: c.textMuted }]}>{Math.round(progress * 100)}% complete · {equb.payments.length} rounds paid</Text>
        {equb.active && equb.currentRound <= equb.members && (
          <Pressable onPress={onPay} style={[styles.payBtn, { borderTopColor: c.equb + "22" }]}>
            <Text style={[styles.payBtnText, { color: c.equb }]}>Pay Round {equb.currentRound}</Text>
            <Feather name="arrow-right" size={14} color={c.equb} />
          </Pressable>
        )}
      </LinearGradient>
    </View>
  );
}

function PayRoundModal({ visible, equb, onClose }: { visible: boolean; equb: Equb | null; onClose: () => void }) {
  const { c } = useTheme();
  const { wallets, payEqubRound } = useData();
  const { user } = useAuth();
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [won, setWon] = useState<boolean | null>(null);
  const [payoutWalletId, setPayoutWalletId] = useState(wallets[0]?.id ?? "");
  if (!equb) return null;
  const handlePay = () => {
    if (won === null) { Alert.alert("Select Status"); return; }
    const ok = payEqubRound(equb.id, walletId, won, won ? payoutWalletId : undefined, user?.name);
    if (!ok) { Alert.alert("Insufficient Balance"); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setWon(null); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Pay Round {equb.currentRound}</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={[styles.amountPreview, { backgroundColor: c.equb + "22" }]}>
            <Text style={[styles.amountLabel, { color: c.textSecondary }]}>Contribution</Text>
            <Text style={[styles.amountValue, { color: c.equb }]}>{fmt(equb.contribution)}</Text>
          </View>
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
          <Text style={[styles.label, { color: c.textSecondary }]}>Winning this round?</Text>
          <View style={styles.chipRow}>
            {([true, false] as const).map((v) => (
              <Pressable key={String(v)} onPress={() => setWon(v)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, won === v && { backgroundColor: v ? c.incomeLight : c.expenseLight, borderColor: v ? c.income : c.expense }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, won === v && { color: v ? c.income : c.expense }]}>{v ? "Yes — I'm winning!" : "No"}</Text>
              </Pressable>
            ))}
          </View>
          {won === true && (
            <>
              <Text style={[styles.label, { color: c.textSecondary }]}>Receive payout into</Text>
              <View style={styles.chipRow}>
                {wallets.map((w) => (
                  <Pressable key={w.id} onPress={() => setPayoutWalletId(w.id)}
                    style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, payoutWalletId === w.id && { backgroundColor: c.incomeLight, borderColor: c.income }]}>
                    <Text style={[styles.chipText, { color: c.textSecondary }, payoutWalletId === w.id && { color: c.income }]}>{w.name}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={[styles.amountPreview, { backgroundColor: c.incomeLight }]}>
                <Text style={[styles.amountLabel, { color: c.textSecondary }]}>Net Pool you receive</Text>
                <Text style={[styles.amountValue, { color: c.income }]}>{fmt((equb.members - 1) * equb.contribution)}</Text>
              </View>
            </>
          )}
          <Pressable onPress={handlePay} style={styles.saveBtn}>
            <LinearGradient colors={[c.equb, "#7C3AED"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: "#fff" }]}>Confirm Payment</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddEqubModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { addEqub } = useData();
  const [name, setName] = useState("");
  const [members, setMembers] = useState("");
  const [contribution, setContribution] = useState("");
  const [interval, setInterval] = useState<EqubInterval>("monthly");
  const handleSave = () => {
    if (!name.trim() || !members || !contribution) { Alert.alert("Fill all fields"); return; }
    addEqub({ name, members: parseInt(members), contribution: parseFloat(contribution), startDate: new Date().toISOString(), interval, active: true });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setMembers(""); setContribution(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>New Equb</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Equb Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={name} onChangeText={setName} placeholder="e.g. Monthly Staff Equb" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Number of Members</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={members} onChangeText={setMembers} keyboardType="number-pad" placeholder="5" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Contribution per Round (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={contribution} onChangeText={setContribution} keyboardType="decimal-pad" placeholder="5000" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Interval</Text>
          <View style={styles.chipRow}>
            {INTERVALS.map((inv) => (
              <Pressable key={inv.value} onPress={() => setInterval(inv.value)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, interval === inv.value && { backgroundColor: c.equbLight, borderColor: c.equb }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, interval === inv.value && { color: c.equb }]}>{inv.label}</Text>
              </Pressable>
            ))}
          </View>
          {members && contribution && (
            <View style={[styles.amountPreview, { backgroundColor: c.equbLight }]}>
              <Text style={[styles.amountLabel, { color: c.textSecondary }]}>Net Pool when winning</Text>
              <Text style={[styles.amountValue, { color: c.equb }]}>{fmt((parseInt(members) - 1) * parseFloat(contribution) || 0)}</Text>
            </View>
          )}
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.equb, "#7C3AED"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: "#fff" }]}>Create Equb</Text>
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
  const { c } = useTheme();
  const { equbs } = useData();
  const { canManageFinancials } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [payingEqub, setPayingEqub] = useState<Equb | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);
  const filtered = useMemo(() =>
    equbs.filter((e) => inDateRange(e.startDate, dateRange)),
    [equbs, dateRange]
  );

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.pageTitle, { color: c.text }]}>Equb</Text>
        {canManageFinancials() && (
          <Pressable onPress={() => setShowAdd(true)} style={styles.addBtn}>
            <LinearGradient colors={[c.equb, "#7C3AED"]} style={styles.addBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Feather name="plus" size={18} color="#fff" />
            </LinearGradient>
          </Pressable>
        )}
      </View>

      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} />

      <FlatList
        data={filtered}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => <EqubCard equb={item} onPay={() => setPayingEqub(item)} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom), gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="users" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No Equbs{datePreset !== "all" ? " in this period" : " yet"}</Text>
          </View>
        }
      />
      <AddEqubModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <PayRoundModal visible={!!payingEqub} equb={payingEqub} onClose={() => setPayingEqub(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, paddingBottom: 12 },
  pageTitle: { fontSize: 24, fontWeight: "800" as const },
  addBtn: { borderRadius: 14, overflow: "hidden" },
  addBtnGrad: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  equbCard: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  equbGrad: { padding: 18 },
  equbName: { fontSize: 17, fontWeight: "700" as const },
  equbSub: { fontSize: 13, marginTop: 2 },
  roundBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  roundText: { fontSize: 12, fontWeight: "600" as const },
  equbStats: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingTop: 14, borderTopWidth: 1 },
  statLabel: { fontSize: 11, marginBottom: 4 },
  statValue: { fontSize: 14, fontWeight: "700" as const },
  progressBar: { height: 6, borderRadius: 3, marginTop: 14, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  progressLabel: { fontSize: 11, marginTop: 4 },
  payBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  payBtnText: { fontSize: 14, fontWeight: "600" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  chipSub: { fontSize: 10, marginTop: 1 },
  amountPreview: { borderRadius: 12, padding: 16, marginBottom: 16 },
  amountLabel: { fontSize: 12 },
  amountValue: { fontSize: 20, fontWeight: "800" as const, marginTop: 4 },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const },
});
