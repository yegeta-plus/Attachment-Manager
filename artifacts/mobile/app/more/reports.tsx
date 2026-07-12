import { useAuth } from "@/contexts/AuthContext";
import { useData, type DistributionSnapshot } from "@/contexts/DataContext";
import { useTheme } from "@/contexts/ThemeContext";
import { formatEthiopian } from "@/utils/ethiopianCalendar";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmt(n: number) {
  return `ETB ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function fmtShort(n: number) {
  return `ETB ${n.toLocaleString("en-US")}`;
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const TABS = ["Cash Flow", "Distribution"] as const;
type Tab = (typeof TABS)[number];

function isoRange(year: number, month: number): { start: string; end: string } {
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export default function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { transactions, wallets, distributions, runDistribution } = useData();
  const { users, canManageFinancials } = useAuth();
  const now = new Date();

  const [activeTab, setActiveTab] = useState<Tab>("Cash Flow");
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear] = useState(now.getFullYear());
  const [distNote, setDistNote] = useState("");
  const [expandedSnap, setExpandedSnap] = useState<string | null>(null);
  const [showNoteInput, setShowNoteInput] = useState(false);

  const styles = useMemo(() => makeStyles(c), [c]);

  const monthTxs = useMemo(() => transactions.filter((t) => {
    const d = new Date(t.date);
    return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
  }), [transactions, selectedMonth, selectedYear]);

  const income = monthTxs
    .filter((t) => t.type === "income" || t.type === "equb_payout" || t.type === "loan_received")
    .reduce((s, t) => s + t.amount, 0);
  const expense = monthTxs
    .filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring")
    .reduce((s, t) => s + t.amount, 0);
  const profit = income - expense;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    monthTxs.forEach((t) => {
      if (!map[t.category]) map[t.category] = { income: 0, expense: 0 };
      if (t.type === "income" || t.type === "equb_payout") map[t.category].income += t.amount;
      else if (t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment") map[t.category].expense += t.amount;
    });
    return Object.entries(map)
      .map(([cat, vals]) => ({ cat, ...vals }))
      .sort((a, b) => (b.income + b.expense) - (a.income + a.expense));
  }, [monthTxs]);

  const totalBalance = wallets.reduce((s, w) => s + w.balance, 0);

  const partners = useMemo(() =>
    users.filter((u) => u.role === "super_admin" || u.role === "admin"),
    [users]);

  const { start: distStart, end: distEnd } = isoRange(selectedYear, selectedMonth);
  const distPeriodIncome = useMemo(() => {
    return transactions
      .filter((t) => {
        const d = new Date(t.date);
        return d >= new Date(distStart) && d <= new Date(distEnd) && t.type === "income";
      })
      .reduce((s, t) => s + t.amount, 0);
  }, [transactions, distStart, distEnd]);
  const distPeriodExpense = useMemo(() => {
    return transactions
      .filter((t) => {
        const d = new Date(t.date);
        return d >= new Date(distStart) && d <= new Date(distEnd) && (t.type === "expense" || t.type === "recurring");
      })
      .reduce((s, t) => s + t.amount, 0);
  }, [transactions, distStart, distEnd]);
  const distributable = Math.max(0, distPeriodIncome - distPeriodExpense);
  const perShare = partners.length > 0
    ? Math.floor((distributable / partners.length) * 100) / 100
    : 0;

  function handleRunDistribution() {
    if (!canManageFinancials()) {
      Alert.alert("Permission Denied", "Only admins can run distributions.");
      return;
    }
    if (distributable <= 0) {
      Alert.alert("No Profit", "There is no distributable profit for this period.");
      return;
    }
    const snapshot = runDistribution({
      periodLabel: `${MONTHS[selectedMonth]} ${selectedYear}`,
      periodStart: distStart,
      periodEnd: distEnd,
      partners: partners.map((u) => ({ partnerId: u.id, partnerName: u.name, share: 0 })),
      note: distNote.trim() || undefined,
    });
    setDistNote("");
    setShowNoteInput(false);
    setExpandedSnap(snapshot.id);
    Alert.alert("Distribution Computed", `ETB ${distributable.toLocaleString()} distributed equally across ${partners.length} partners.`);
  }

  const periodLabel = `${MONTHS[selectedMonth]} ${selectedYear}`;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={[styles.tabs, { backgroundColor: c.card, borderColor: c.border }]}>
        {TABS.map((tab) => (
          <Pressable key={tab} onPress={() => setActiveTab(tab)}
            style={[styles.tab, activeTab === tab && { backgroundColor: c.primary + "22" }]}>
            <Text style={[styles.tabText, { color: activeTab === tab ? c.primary : c.textSecondary },
              activeTab === tab && { fontWeight: "700" }]}>{tab}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 + (Platform.OS === "web" ? 34 : insets.bottom) }}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={styles.monthScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {MONTHS.map((m, i) => (
            <Pressable key={m} onPress={() => setSelectedMonth(i)}
              style={[styles.monthChip, { backgroundColor: c.card, borderColor: c.border },
                selectedMonth === i && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
              <Text style={[styles.monthChipText, { color: c.textSecondary },
                selectedMonth === i && { color: c.primary, fontWeight: "600" }]}>{m}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {activeTab === "Cash Flow" && (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: c.text }]}>{periodLabel} Summary</Text>
              <View style={styles.statsGrid}>
                <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.income + "44" }]}>
                  <View style={[styles.statIcon, { backgroundColor: c.incomeLight }]}>
                    <Feather name="arrow-down-left" size={16} color={c.income} />
                  </View>
                  <Text style={[styles.statLabel, { color: c.textSecondary }]}>Income</Text>
                  <Text style={[styles.statValue, { color: c.income }]}>{fmtShort(income)}</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: c.card, borderColor: c.expense + "44" }]}>
                  <View style={[styles.statIcon, { backgroundColor: c.expenseLight }]}>
                    <Feather name="arrow-up-right" size={16} color={c.expense} />
                  </View>
                  <Text style={[styles.statLabel, { color: c.textSecondary }]}>Expense</Text>
                  <Text style={[styles.statValue, { color: c.expense }]}>{fmtShort(expense)}</Text>
                </View>
                <View style={[styles.statCard, { flex: 2, backgroundColor: c.card, borderColor: (profit >= 0 ? c.primary : c.expense) + "44" }]}>
                  <View style={[styles.statIcon, { backgroundColor: profit >= 0 ? c.primaryLight : c.expenseLight }]}>
                    <Feather name={profit >= 0 ? "trending-up" : "trending-down"} size={16} color={profit >= 0 ? c.primary : c.expense} />
                  </View>
                  <Text style={[styles.statLabel, { color: c.textSecondary }]}>Net Profit</Text>
                  <Text style={[styles.statValue, { color: profit >= 0 ? c.primary : c.expense }]}>
                    {profit >= 0 ? "+" : ""}{fmtShort(profit)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: c.text }]}>Wallet Balances</Text>
              <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                {wallets.length === 0 && (
                  <Text style={[styles.emptyText, { color: c.textMuted, textAlign: "center", paddingVertical: 16 }]}>No wallets yet</Text>
                )}
                {wallets.map((w, i) => (
                  <View key={w.id} style={[styles.walletRow, i < wallets.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border + "44" }]}>
                    <View style={[styles.walletDot, { backgroundColor: w.color }]} />
                    <Text style={[styles.walletRowName, { color: c.text }]}>{w.name}</Text>
                    <View style={{ flex: 1 }}>
                      <View style={[styles.walletBar, { backgroundColor: c.cardElevated }]}>
                        <View style={[styles.walletBarFill, {
                          width: totalBalance > 0 ? `${Math.min((w.balance / totalBalance) * 100, 100)}%` as `${number}%` : "0%",
                          backgroundColor: w.color,
                        }]} />
                      </View>
                    </View>
                    <Text style={[styles.walletRowAmt, { color: w.color }]}>{fmtShort(w.balance)}</Text>
                  </View>
                ))}
              </View>
            </View>

            {categoryBreakdown.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>By Category</Text>
                <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
                  {categoryBreakdown.map((item, i) => (
                    <View key={item.cat} style={[styles.catRow, i < categoryBreakdown.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border + "44" }]}>
                      <Text style={[styles.catName, { color: c.text }]}>{item.cat}</Text>
                      <View style={styles.catAmounts}>
                        {item.income > 0 && <Text style={[styles.catAmt, { color: c.income }]}>+{fmtShort(item.income)}</Text>}
                        {item.expense > 0 && <Text style={[styles.catAmt, { color: c.expense }]}>-{fmtShort(item.expense)}</Text>}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {monthTxs.length === 0 && (
              <View style={styles.empty}>
                <Feather name="bar-chart-2" size={40} color={c.textMuted} />
                <Text style={[styles.emptyText, { color: c.textMuted }]}>No transactions in {periodLabel}</Text>
              </View>
            )}
          </>
        )}

        {activeTab === "Distribution" && (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: c.text }]}>Profit Distribution — {periodLabel}</Text>

              <View style={[styles.distSummary, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={styles.distRow}>
                  <View style={styles.distRowLeft}>
                    <View style={[styles.distIcon, { backgroundColor: c.incomeLight }]}>
                      <Feather name="arrow-down-left" size={14} color={c.income} />
                    </View>
                    <Text style={[styles.distRowLabel, { color: c.textSecondary }]}>Period Income</Text>
                  </View>
                  <Text style={[styles.distRowValue, { color: c.income }]}>{fmtShort(distPeriodIncome)}</Text>
                </View>
                <View style={[styles.distRow, { borderTopWidth: 1, borderTopColor: c.border + "44" }]}>
                  <View style={styles.distRowLeft}>
                    <View style={[styles.distIcon, { backgroundColor: c.expenseLight }]}>
                      <Feather name="arrow-up-right" size={14} color={c.expense} />
                    </View>
                    <Text style={[styles.distRowLabel, { color: c.textSecondary }]}>Period Expense</Text>
                  </View>
                  <Text style={[styles.distRowValue, { color: c.expense }]}>-{fmtShort(distPeriodExpense)}</Text>
                </View>
                <View style={[styles.distRow, { borderTopWidth: 1, borderTopColor: c.border + "44" }]}>
                  <View style={styles.distRowLeft}>
                    <View style={[styles.distIcon, { backgroundColor: distributable > 0 ? c.primaryLight : c.cardElevated }]}>
                      <Feather name="pie-chart" size={14} color={distributable > 0 ? c.primary : c.textMuted} />
                    </View>
                    <Text style={[styles.distRowLabel, { color: c.text, fontWeight: "700" }]}>Distributable</Text>
                  </View>
                  <Text style={[styles.distRowValue, { color: distributable > 0 ? c.primary : c.textMuted, fontWeight: "800", fontSize: 16 }]}>
                    {fmtShort(distributable)}
                  </Text>
                </View>
              </View>

              <View style={[styles.partnerCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={styles.partnerHeader}>
                  <Feather name="users" size={15} color={c.primary} />
                  <Text style={[styles.partnerHeaderText, { color: c.text }]}>
                    {partners.length} Partner{partners.length !== 1 ? "s" : ""} — Equal Split
                  </Text>
                </View>
                {partners.map((p, i) => (
                  <View key={p.id} style={[styles.partnerRow, i < partners.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border + "44" }]}>
                    <View style={[styles.partnerAvatar, { backgroundColor: c.primary + "22" }]}>
                      <Text style={[styles.partnerAvatarText, { color: c.primary }]}>{p.name[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.partnerName, { color: c.text }]}>{p.name}</Text>
                      <Text style={[styles.partnerRole, { color: c.textMuted }]}>{p.role.replace("_", " ")}</Text>
                    </View>
                    <Text style={[styles.partnerShare, { color: distributable > 0 ? c.primary : c.textMuted }]}>
                      {fmt(perShare)}
                    </Text>
                  </View>
                ))}
                {partners.length === 0 && (
                  <Text style={[styles.emptyText, { color: c.textMuted, textAlign: "center", paddingVertical: 12 }]}>
                    No admin partners found
                  </Text>
                )}
              </View>

              {showNoteInput && (
                <View style={[styles.noteCard, { backgroundColor: c.card, borderColor: c.border }]}>
                  <Text style={[styles.noteLabel, { color: c.textSecondary }]}>Note (optional)</Text>
                  <TextInput
                    style={[styles.noteInput, { color: c.text, borderColor: c.border, backgroundColor: c.cardElevated }]}
                    value={distNote}
                    onChangeText={setDistNote}
                    placeholder="e.g. Q1 profit sharing…"
                    placeholderTextColor={c.textMuted}
                    multiline
                  />
                </View>
              )}

              <View style={styles.distActions}>
                <Pressable
                  onPress={() => setShowNoteInput((v) => !v)}
                  style={[styles.noteToggle, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
                  <Feather name={showNoteInput ? "x" : "edit-3"} size={14} color={c.textSecondary} />
                  <Text style={[styles.noteToggleText, { color: c.textSecondary }]}>
                    {showNoteInput ? "Remove note" : "Add note"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleRunDistribution}
                  style={[styles.runBtn, { backgroundColor: distributable > 0 ? c.primary : c.border, opacity: distributable > 0 ? 1 : 0.5 }]}>
                  <Feather name="play" size={15} color="#fff" />
                  <Text style={styles.runBtnText}>Run Distribution</Text>
                </Pressable>
              </View>

              <Text style={[styles.distNote, { color: c.textMuted }]}>
                * Distributable = P&L income minus operating expenses only. Loan principal and equb flows are excluded.
              </Text>
            </View>

            {distributions.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>History</Text>
                {distributions.map((snap) => (
                  <SnapshotCard
                    key={snap.id}
                    snap={snap}
                    expanded={expandedSnap === snap.id}
                    onToggle={() => setExpandedSnap((v) => v === snap.id ? null : snap.id)}
                    c={c}
                    styles={styles}
                  />
                ))}
              </View>
            )}

            {distributions.length === 0 && (
              <View style={styles.empty}>
                <Feather name="pie-chart" size={40} color={c.textMuted} />
                <Text style={[styles.emptyText, { color: c.textMuted }]}>No distributions run yet</Text>
                <Text style={[styles.emptySubText, { color: c.textMuted }]}>
                  Each run creates a read-only snapshot for your records
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function SnapshotCard({ snap, expanded, onToggle, c, styles }: {
  snap: DistributionSnapshot;
  expanded: boolean;
  onToggle: () => void;
  c: ReturnType<typeof makeColors>;
  styles: ReturnType<typeof makeStyles>;
}) {
  const profit = snap.totalDistributable;
  const profitColor = profit > 0 ? c.primary : c.textMuted;
  const computedEth = formatEthiopian(new Date(snap.computedAt));
  return (
    <Pressable onPress={onToggle}
      style={[styles.snapCard, { backgroundColor: c.card, borderColor: c.border }]}>
      <View style={styles.snapHeader}>
        <View style={[styles.snapBadge, { backgroundColor: c.primaryLight }]}>
          <Feather name="pie-chart" size={13} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.snapPeriod, { color: c.text }]}>{snap.periodLabel}</Text>
          <Text style={[styles.snapMeta, { color: c.textMuted }]}>
            {snap.partnerCount} partners · Run {computedEth}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.snapTotal, { color: profitColor }]}>
            {fmtShort(profit)}
          </Text>
          <Feather name={expanded ? "chevron-up" : "chevron-down"} size={14} color={c.textMuted} />
        </View>
      </View>

      {expanded && (
        <View style={[styles.snapDetail, { borderTopColor: c.border + "44" }]}>
          <View style={styles.snapStatRow}>
            <Text style={[styles.snapStatLabel, { color: c.textSecondary }]}>Income</Text>
            <Text style={[styles.snapStatValue, { color: c.income }]}>+{fmtShort(snap.totalIncome)}</Text>
          </View>
          <View style={styles.snapStatRow}>
            <Text style={[styles.snapStatLabel, { color: c.textSecondary }]}>Expense</Text>
            <Text style={[styles.snapStatValue, { color: c.expense }]}>-{fmtShort(snap.totalExpense)}</Text>
          </View>
          <View style={styles.snapStatRow}>
            <Text style={[styles.snapStatLabel, { color: c.textSecondary }]}>Per-Partner Share</Text>
            <Text style={[styles.snapStatValue, { color: c.primary, fontWeight: "800" }]}>{fmt(snap.perPartnerShare)}</Text>
          </View>
          {snap.note && (
            <View style={[styles.snapNoteRow, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
              <Feather name="file-text" size={12} color={c.textSecondary} />
              <Text style={[styles.snapNoteText, { color: c.textSecondary }]}>{snap.note}</Text>
            </View>
          )}
          <Text style={[styles.snapPartnerHeader, { color: c.textSecondary }]}>Partner Breakdown</Text>
          {snap.partnerShares.map((ps) => (
            <View key={ps.partnerId} style={styles.snapPartnerRow}>
              <View style={[styles.partnerAvatar, { backgroundColor: c.primary + "22" }]}>
                <Text style={[styles.partnerAvatarText, { color: c.primary }]}>{ps.partnerName[0]}</Text>
              </View>
              <Text style={[styles.snapPartnerName, { color: c.text }]}>{ps.partnerName}</Text>
              <Text style={[styles.snapPartnerShare, { color: c.primary }]}>{fmt(ps.share)}</Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

function makeColors(c: ReturnType<typeof useTheme>["c"]) { return c; }
type C = ReturnType<typeof makeColors>;

function makeStyles(c: C) {
  return StyleSheet.create({
    root: { flex: 1 },
    tabs: { flexDirection: "row", marginHorizontal: 16, marginVertical: 12, borderRadius: 12, borderWidth: 1, overflow: "hidden" },
    tab: { flex: 1, paddingVertical: 10, alignItems: "center" },
    tabText: { fontSize: 14 },
    monthScroll: { marginBottom: 4 },
    monthChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
    monthChipText: { fontSize: 13 },
    section: { paddingHorizontal: 16, marginTop: 20 },
    sectionTitle: { fontSize: 16, fontWeight: "700" as const, marginBottom: 12 },
    statsGrid: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 10 },
    statCard: { flex: 1, minWidth: "45%" as const, borderRadius: 14, padding: 14, borderWidth: 1 },
    statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center" as const, justifyContent: "center" as const, marginBottom: 8 },
    statLabel: { fontSize: 12 },
    statValue: { fontSize: 15, fontWeight: "800" as const, marginTop: 4 },
    card: { borderRadius: 16, padding: 16, borderWidth: 1 },
    walletRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingVertical: 8 },
    walletDot: { width: 10, height: 10, borderRadius: 5 },
    walletRowName: { fontSize: 13, width: 70 },
    walletBar: { height: 6, borderRadius: 3, overflow: "hidden" as const },
    walletBarFill: { height: 6, borderRadius: 3 },
    walletRowAmt: { fontSize: 13, fontWeight: "700" as const, width: 90, textAlign: "right" as const },
    catRow: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, paddingVertical: 10 },
    catName: { fontSize: 14, flex: 1 },
    catAmounts: { flexDirection: "row" as const, gap: 10 },
    catAmt: { fontSize: 13, fontWeight: "700" as const },
    empty: { alignItems: "center" as const, paddingVertical: 60, gap: 12 },
    emptyText: { fontSize: 15 },
    emptySubText: { fontSize: 13, textAlign: "center" as const, paddingHorizontal: 32 },
    distSummary: { borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: "hidden" as const },
    distRow: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, padding: 14 },
    distRowLeft: { flexDirection: "row" as const, alignItems: "center" as const, gap: 10 },
    distIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center" as const, justifyContent: "center" as const },
    distRowLabel: { fontSize: 13 },
    distRowValue: { fontSize: 14, fontWeight: "700" as const },
    partnerCard: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 12 },
    partnerHeader: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8, marginBottom: 12 },
    partnerHeaderText: { fontSize: 14, fontWeight: "700" as const },
    partnerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 10 },
    partnerAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center" as const, justifyContent: "center" as const },
    partnerAvatarText: { fontSize: 15, fontWeight: "700" as const },
    partnerName: { fontSize: 14, fontWeight: "600" as const },
    partnerRole: { fontSize: 12, marginTop: 2, textTransform: "capitalize" as const },
    partnerShare: { fontSize: 14, fontWeight: "800" as const },
    noteCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
    noteLabel: { fontSize: 12, marginBottom: 6 },
    noteInput: { borderRadius: 10, borderWidth: 1, padding: 10, fontSize: 14, minHeight: 64 },
    distActions: { flexDirection: "row" as const, gap: 10, marginBottom: 10 },
    noteToggle: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
    noteToggleText: { fontSize: 13 },
    runBtn: { flex: 1, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8, borderRadius: 12, paddingVertical: 13 },
    runBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" as const },
    distNote: { fontSize: 11, marginTop: 4, marginBottom: 8, lineHeight: 16 },
    snapCard: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 10 },
    snapHeader: { flexDirection: "row" as const, alignItems: "center" as const, gap: 12 },
    snapBadge: { width: 36, height: 36, borderRadius: 10, alignItems: "center" as const, justifyContent: "center" as const },
    snapPeriod: { fontSize: 15, fontWeight: "700" as const },
    snapMeta: { fontSize: 12, marginTop: 2 },
    snapTotal: { fontSize: 15, fontWeight: "800" as const },
    snapDetail: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, gap: 8 },
    snapStatRow: { flexDirection: "row" as const, justifyContent: "space-between" as const, alignItems: "center" as const },
    snapStatLabel: { fontSize: 13 },
    snapStatValue: { fontSize: 14, fontWeight: "700" as const },
    snapNoteRow: { flexDirection: "row" as const, gap: 6, alignItems: "flex-start" as const, borderRadius: 8, borderWidth: 1, padding: 10, marginTop: 4 },
    snapNoteText: { fontSize: 12, flex: 1 },
    snapPartnerHeader: { fontSize: 12, fontWeight: "600" as const, marginTop: 8, marginBottom: 4 },
    snapPartnerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingVertical: 6 },
    snapPartnerName: { flex: 1, fontSize: 13 },
    snapPartnerShare: { fontSize: 14, fontWeight: "700" as const },
  });
}
