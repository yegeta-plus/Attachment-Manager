import AIFloatingWidget from "@/components/AIFloatingWidget";
import { useAuth } from "@/contexts/AuthContext";
import { useData, type Transaction, type UpcomingPayment, type Wallet } from "@/contexts/DataContext";
import { useTheme, type ThemeColors, type ThemeMode } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// ── Formatters ────────────────────────────────────────────────────────────────
function fmtFull(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }
function fmtCompact(n: number) {
  if (n >= 1_000_000) return `ETB ${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `ETB ${(n / 1_000).toFixed(1)}K`;
  return `ETB ${n.toLocaleString()}`;
}
function fmtDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function getTrend(current: number, prev: number): { pct: number; up: boolean } {
  if (prev === 0) return { pct: 0, up: true };
  const pct = Math.round(((current - prev) / prev) * 100);
  return { pct: Math.abs(pct), up: pct >= 0 };
}
function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
function getDateStr() {
  return new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

// ── Sub-components ─────────────────────────────────────────────────────────────
function KPICard({ label, value, prev, icon, color, light, hideTrend }: {
  label: string; value: number; prev: number;
  icon: string; color: string; light: string; hideTrend?: boolean;
}) {
  const { c } = useTheme();
  const trend = getTrend(value, prev);
  return (
    <View style={[kpiStyles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={[kpiStyles.iconBox, { backgroundColor: light }]}>
          <Feather name={icon as "trending-up"} size={14} color={color} />
        </View>
        {!hideTrend && prev > 0 && (
          <View style={[kpiStyles.trendBadge, { backgroundColor: trend.up ? "#22C55E18" : "#EF444418" }]}>
            <Feather name={trend.up ? "arrow-up-right" : "arrow-down-right"} size={10} color={trend.up ? "#22C55E" : "#EF4444"} />
            <Text style={[kpiStyles.trendText, { color: trend.up ? "#22C55E" : "#EF4444" }]}>{trend.pct}%</Text>
          </View>
        )}
      </View>
      <Text style={[kpiStyles.value, { color }]}>{fmtCompact(value)}</Text>
      <Text style={[kpiStyles.label, { color: c.textMuted }]}>{label}</Text>
    </View>
  );
}

const kpiStyles = StyleSheet.create({
  card: { flex: 1, borderRadius: 14, padding: 12, borderWidth: 1 },
  iconBox: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  trendBadge: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  trendText: { fontSize: 10, fontWeight: "700" as const },
  value: { fontSize: 17, fontWeight: "800" as const, marginTop: 10, letterSpacing: -0.3 },
  label: { fontSize: 11, marginTop: 3 },
});

function CashFlowChart({ income, expense, labels }: { income: number[]; expense: number[]; labels: string[] }) {
  const { c } = useTheme();
  const max = Math.max(...income, ...expense, 1);
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: 56 }}>
        {income.map((val, i) => (
          <View key={i} style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 1 }}>
            <View style={{ flex: 1, height: Math.max(4, (val / max) * 56), backgroundColor: c.income, borderRadius: 3, opacity: 0.85 }} />
            <View style={{ flex: 1, height: Math.max(4, (expense[i] / max) * 56), backgroundColor: c.expense, borderRadius: 3, opacity: 0.65 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", marginTop: 6 }}>
        {labels.map((l, i) => (
          <Text key={i} style={{ flex: 1, textAlign: "center", fontSize: 10, color: c.textMuted }}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

function ObligationRow({ item }: { item: UpcomingPayment }) {
  const { c } = useTheme();
  const urgent = item.daysLeft <= 5;
  const color = urgent ? c.expense : item.daysLeft <= 10 ? c.accent : c.textSecondary;
  const icons: Record<string, string> = { equb: "users", loan: "trending-down", recurring: "repeat", receivable: "inbox" };
  return (
    <View style={[oblStyles.row, { borderBottomColor: c.border + "55" }]}>
      <View style={[oblStyles.icon, { backgroundColor: color + "22" }]}>
        <Feather name={icons[item.type] as "users"} size={13} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[oblStyles.name, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
        <Text style={[oblStyles.due, { color }]}>
          {item.daysLeft === 0 ? "Due today!" : item.daysLeft === 1 ? "Due tomorrow" : `Due in ${item.daysLeft} days`}
        </Text>
      </View>
      <Text style={[oblStyles.amount, { color }]}>{fmtCompact(item.amount)}</Text>
    </View>
  );
}
const oblStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: 1 },
  icon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 13, fontWeight: "600" as const },
  due: { fontSize: 11, marginTop: 1 },
  amount: { fontSize: 13, fontWeight: "700" as const },
});

function WalletPill({ wallet }: { wallet: Wallet }) {
  const { c } = useTheme();
  return (
    <Pressable style={[walStyles.pill, { backgroundColor: c.card, borderColor: wallet.color + "55" }]}
      onPress={() => router.push("/(tabs)/wallets")}>
      <View style={[walStyles.dot, { backgroundColor: wallet.color }]} />
      <View>
        <Text style={[walStyles.name, { color: c.textSecondary }]}>{wallet.name}</Text>
        <Text style={[walStyles.balance, { color: wallet.color }]}>{fmtCompact(wallet.balance)}</Text>
      </View>
    </Pressable>
  );
}
const walStyles = StyleSheet.create({
  pill: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, minWidth: 130, gap: 8, flexDirection: "row", alignItems: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontSize: 11, fontWeight: "500" as const },
  balance: { fontSize: 14, fontWeight: "700" as const, marginTop: 1 },
});

function RecentTxRow({ tx }: { tx: Transaction }) {
  const { c } = useTheme();
  const { getWallet } = useData();
  const wallet = getWallet(tx.walletId);
  const isIn = tx.type === "income" || tx.type === "equb_payout" || tx.type === "loan_received";
  const isTransfer = tx.type === "transfer";
  const color = isIn ? c.income : isTransfer ? c.transfer : c.expense;
  const icon = isIn ? "arrow-down-left" : isTransfer ? "repeat" : "arrow-up-right";
  const sign = isIn ? "+" : isTransfer ? "" : "-";
  return (
    <View style={[txStyles.row, { borderBottomColor: c.border + "55" }]}>
      <View style={[txStyles.icon, { backgroundColor: color + "22" }]}>
        <Feather name={icon as "repeat"} size={14} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[txStyles.cat, { color: c.text }]} numberOfLines={1}>{tx.category}</Text>
        <Text style={[txStyles.meta, { color: c.textMuted }]}>{wallet?.name ?? "—"} · {fmtDate(tx.date)}</Text>
      </View>
      <Text style={[txStyles.amount, { color }]}>{sign}{fmtCompact(tx.amount)}</Text>
    </View>
  );
}
const txStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cat: { fontSize: 13, fontWeight: "600" as const },
  meta: { fontSize: 11, marginTop: 2 },
  amount: { fontSize: 13, fontWeight: "700" as const },
});

// ── Notifications Modal ────────────────────────────────────────────────────────
function NotificationsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { getUpcomingPayments, activityLogs } = useData();
  const upcoming = getUpcomingPayments();
  const urgent = upcoming.filter((u) => u.daysLeft <= 3);
  const soon = upcoming.filter((u) => u.daysLeft > 3 && u.daysLeft <= 14);
  const recentLogs = activityLogs.slice(0, 5);
  const icons: Record<string, "users" | "trending-down" | "repeat" | "inbox"> = { equb: "users", loan: "trending-down", recurring: "repeat", receivable: "inbox" };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "#00000066" }} onPress={onClose} />
      <View style={[notifStyles.sheet, { backgroundColor: c.card }]}>
        <View style={[notifStyles.handle, { backgroundColor: c.border }]} />
        <View style={notifStyles.header}>
          <Text style={[notifStyles.title, { color: c.text }]}>Notifications</Text>
          <Pressable onPress={onClose} style={[notifStyles.closeBtn, { backgroundColor: c.cardElevated }]}>
            <Feather name="x" size={16} color={c.textSecondary} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: "80%" }}>
          {urgent.length > 0 && (
            <View style={notifStyles.section}>
              <View style={notifStyles.sectionLabel}>
                <View style={[notifStyles.dot, { backgroundColor: c.expense }]} />
                <Text style={[notifStyles.sectionTitle, { color: c.expense }]}>Urgent — Due in ≤3 days</Text>
              </View>
              {urgent.map((u) => (
                <View key={u.id} style={[notifStyles.item, { backgroundColor: c.expenseLight + "66", borderColor: c.expense + "33" }]}>
                  <View style={[notifStyles.icon, { backgroundColor: c.expenseLight }]}>
                    <Feather name={icons[u.type]} size={14} color={c.expense} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[notifStyles.itemName, { color: c.text }]}>{u.name}</Text>
                    <Text style={[notifStyles.itemSub, { color: c.expense }]}>
                      {u.daysLeft === 0 ? "Due today!" : `Due in ${u.daysLeft} day${u.daysLeft !== 1 ? "s" : ""}`}
                    </Text>
                  </View>
                  <Text style={[notifStyles.itemAmt, { color: c.expense }]}>ETB {u.amount.toLocaleString()}</Text>
                </View>
              ))}
            </View>
          )}
          {soon.length > 0 && (
            <View style={notifStyles.section}>
              <View style={notifStyles.sectionLabel}>
                <View style={[notifStyles.dot, { backgroundColor: c.accent }]} />
                <Text style={[notifStyles.sectionTitle, { color: c.accent }]}>Coming Soon</Text>
              </View>
              {soon.map((u) => (
                <View key={u.id} style={[notifStyles.item, { backgroundColor: c.accentLight + "66", borderColor: c.accent + "22" }]}>
                  <View style={[notifStyles.icon, { backgroundColor: c.accentLight }]}>
                    <Feather name={icons[u.type]} size={14} color={c.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[notifStyles.itemName, { color: c.text }]}>{u.name}</Text>
                    <Text style={[notifStyles.itemSub, { color: c.textSecondary }]}>Due in {u.daysLeft} days</Text>
                  </View>
                  <Text style={[notifStyles.itemAmt, { color: c.accent }]}>ETB {u.amount.toLocaleString()}</Text>
                </View>
              ))}
            </View>
          )}
          {urgent.length === 0 && soon.length === 0 && (
            <View style={[notifStyles.section, { alignItems: "center", paddingVertical: 20 }]}>
              <Feather name="check-circle" size={32} color={c.income} />
              <Text style={[notifStyles.sectionTitle, { color: c.income, marginTop: 8 }]}>All clear!</Text>
              <Text style={[notifStyles.itemSub, { color: c.textMuted, textAlign: "center", marginTop: 4 }]}>No urgent payments due</Text>
            </View>
          )}
          {recentLogs.length > 0 && (
            <View style={notifStyles.section}>
              <View style={notifStyles.sectionLabel}>
                <View style={[notifStyles.dot, { backgroundColor: c.textSecondary }]} />
                <Text style={[notifStyles.sectionTitle, { color: c.textSecondary }]}>Recent Activity</Text>
              </View>
              {recentLogs.map((log) => {
                const color = log.action === "created" ? c.income : log.action === "deleted" ? c.expense : log.action === "paid" ? c.primary : c.textSecondary;
                return (
                  <View key={log.id} style={[notifStyles.item, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
                    <View style={[notifStyles.icon, { backgroundColor: color + "22" }]}>
                      <Feather name={log.action === "created" ? "plus-circle" : log.action === "deleted" ? "trash-2" : log.action === "paid" ? "credit-card" : "edit-2"} size={13} color={color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[notifStyles.itemName, { color: c.text }]} numberOfLines={1}>{log.description}</Text>
                      <Text style={[notifStyles.itemSub, { color: c.textMuted }]}>{log.actor} · {log.entityType}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          <View style={{ height: 30 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const notifStyles = StyleSheet.create({
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  title: { fontSize: 18, fontWeight: "800" as const },
  closeBtn: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  section: { marginBottom: 16 },
  sectionLabel: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  sectionTitle: { fontSize: 12, fontWeight: "700" as const, letterSpacing: 0.3 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, padding: 12, borderWidth: 1, marginBottom: 6 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  itemName: { fontSize: 13, fontWeight: "600" as const },
  itemSub: { fontSize: 11, marginTop: 2 },
  itemAmt: { fontSize: 12, fontWeight: "700" as const },
});

// ── Main screen ───────────────────────────────────────────────────────────────
export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { c, isDark, mode, setMode } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { user } = useAuth();
  const {
    wallets, transactions,
    getTotalBalance, getMonthlyIncome, getMonthlyExpense,
    getLastMonthData, getYearToDate, getHealthScore,
    getWeeklyData, getWeeklyAverageIncome, getUpcomingPayments, getTopCategories,
  } = useData();

  const [balanceHidden, setBalanceHidden] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [, setTick] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  // 1-second ticker for live greeting/date refresh
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Offline detection (web: events; native: periodic ping)
  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      setIsOnline(navigator.onLine);
      const onOnline = () => setIsOnline(true);
      const onOffline = () => setIsOnline(false);
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
      return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
    } else {
      let alive = true;
      const ping = async () => {
        try { await Promise.race([fetch("https://clients3.google.com/generate_204"), new Promise((_, r) => setTimeout(() => r(new Error()), 4000))]); if (alive) setIsOnline(true); }
        catch { if (alive) setIsOnline(false); }
      };
      ping();
      const id = setInterval(ping, 10000);
      return () => { alive = false; clearInterval(id); };
    }
  }, []);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const total = getTotalBalance();
  const income = getMonthlyIncome();
  const expense = getMonthlyExpense();
  const profit = income - expense;
  const health = getHealthScore();
  const weekly = getWeeklyData();
  const weeklyAvgIncome = getWeeklyAverageIncome();
  const upcoming = getUpcomingPayments();
  const lastMonth = getLastMonthData();
  const ytd = getYearToDate();
  const topCats = getTopCategories(3);

  const recentTxs = useMemo(() =>
    [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 6),
    [transactions]
  );

  const urgentCount = upcoming.filter((u) => u.daysLeft <= 7).length;

  const heroGradient: [string, string, string] = isDark
    ? ["#0D2A42", "#0A1A2B", "#070F1C"]
    : ["#E8F8F5", "#EBF4FE", "#F5F7FF"];

  const QUICK_ACTIONS: { icon: string; label: string; route: string; params?: Record<string, string>; color: string }[] = [
    { icon: "plus-circle", label: "Income", route: "/(tabs)/transactions", params: { openAdd: "income" }, color: c.income },
    { icon: "minus-circle", label: "Expense", route: "/(tabs)/transactions", params: { openAdd: "expense" }, color: c.expense },
    { icon: "repeat", label: "Transfer", route: "/(tabs)/transactions", params: { openAdd: "transfer" }, color: c.transfer },
    { icon: "users", label: "Equb", route: "/(tabs)/equb", color: c.equb },
    { icon: "trending-down", label: "Loan", route: "/more/loans", color: c.loan },
    { icon: "bar-chart-2", label: "Report", route: "/more/reports", color: c.accent },
  ];

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 + bottomPad }}
      >
        {/* ── Header ─────────────────────────────────────── */}
        <View style={[styles.header, { paddingTop: topPad + 14 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={[styles.brandMark, { backgroundColor: c.primaryLight }]}>
              <Text style={[styles.brandPlus, { color: c.primary }]}>+</Text>
            </View>
            <View>
              <Text style={[styles.brandName, { color: c.text }]}>PlusZone</Text>
              <Text style={[styles.branchLabel, { color: c.textMuted }]}>{user?.branch ?? "Main Branch"} · ERP</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={[styles.datePill, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[styles.dateText, { color: c.textSecondary }]}>{getDateStr()}</Text>
            </View>
            <Pressable style={[styles.iconBtn, { backgroundColor: c.card, borderColor: c.border }]}
              onPress={() => { const next: ThemeMode = mode === "dark" ? "light" : mode === "light" ? "system" : "dark"; setMode(next); Haptics.selectionAsync(); }}>
              <Feather name={mode === "dark" ? "moon" : mode === "light" ? "sun" : "monitor"} size={17} color={c.textSecondary} />
            </Pressable>
            <Pressable style={[styles.iconBtn, { backgroundColor: c.card, borderColor: c.border }]}
              onPress={() => { Haptics.selectionAsync(); setShowNotifications(true); }}>
              <Feather name="bell" size={17} color={urgentCount > 0 ? c.expense : c.textSecondary} />
              {urgentCount > 0 && <View style={[styles.notifDot, { backgroundColor: c.expense }]}><Text style={styles.notifCount}>{urgentCount}</Text></View>}
            </Pressable>
          </View>
        </View>

        {!isOnline && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginBottom: 6, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.expense + "18", borderWidth: 1, borderColor: c.expense + "44" }}>
            <Feather name="wifi-off" size={14} color={c.expense} />
            <Text style={{ fontSize: 12, fontWeight: "600", color: c.expense }}>Offline — data is saved locally</Text>
          </View>
        )}

        {/* ── Greeting ───────────────────────────────────── */}
        <View style={styles.greeting}>
          <Text style={[styles.greetingText, { color: c.textSecondary }]}>
            {getGreeting()}, <Text style={[styles.greetingName, { color: c.text }]}>{user?.name?.split(" ")[0] ?? "there"}</Text>
          </Text>
        </View>

        {/* ── Hero Balance Card ───────────────────────────── */}
        <LinearGradient colors={heroGradient} style={[styles.heroCard, { borderColor: isDark ? "#1E3A5288" : c.border }]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={styles.heroTop}>
            <View>
              <Text style={[styles.heroLabel, { color: c.textSecondary }]}>Total Portfolio Value</Text>
              <Text style={[styles.heroBalance, { color: c.text }]}>
                {balanceHidden ? "ETB ••••••" : fmtFull(total)}
              </Text>
              <View style={[styles.ytdBadge, { backgroundColor: ytd.profit >= 0 ? c.incomeLight : c.expenseLight }]}>
                <Feather name={ytd.profit >= 0 ? "trending-up" : "trending-down"} size={11} color={ytd.profit >= 0 ? c.income : c.expense} />
                <Text style={[styles.ytdText, { color: ytd.profit >= 0 ? c.income : c.expense }]}>
                  {fmtCompact(Math.abs(ytd.profit))} YTD profit
                </Text>
              </View>
            </View>
            <Pressable style={[styles.eyeBtn, { backgroundColor: c.card + "AA" }]}
              onPress={() => { setBalanceHidden(!balanceHidden); Haptics.selectionAsync(); }}>
              <Feather name={balanceHidden ? "eye-off" : "eye"} size={18} color={c.textSecondary} />
            </Pressable>
          </View>

          {/* P&L Strip */}
          <View style={[styles.plStrip, { borderTopColor: isDark ? "#FFFFFF12" : c.border }]}>
            <View style={styles.plItem}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={[styles.plDot, { backgroundColor: c.income }]} />
                <Text style={[styles.plLabel, { color: c.textSecondary }]}>Income</Text>
              </View>
              <Text style={[styles.plValue, { color: c.income }]}>
                {balanceHidden ? "••••" : fmtCompact(income)}
              </Text>
            </View>
            <View style={[styles.plDivider, { backgroundColor: isDark ? "#FFFFFF12" : c.border }]} />
            <View style={styles.plItem}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={[styles.plDot, { backgroundColor: c.expense }]} />
                <Text style={[styles.plLabel, { color: c.textSecondary }]}>Expenses</Text>
              </View>
              <Text style={[styles.plValue, { color: c.expense }]}>
                {balanceHidden ? "••••" : fmtCompact(expense)}
              </Text>
            </View>
            <View style={[styles.plDivider, { backgroundColor: isDark ? "#FFFFFF12" : c.border }]} />
            <View style={styles.plItem}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={[styles.plDot, { backgroundColor: c.primary }]} />
                <Text style={[styles.plLabel, { color: c.textSecondary }]}>Net Profit</Text>
              </View>
              <Text style={[styles.plValue, { color: profit >= 0 ? c.primary : c.expense }]}>
                {balanceHidden ? "••••" : (profit >= 0 ? "+" : "") + fmtCompact(profit)}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── KPI Grid ───────────────────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.kpiGrid}>
            <KPICard label="MTD Income" value={income} prev={lastMonth.income} icon="arrow-down-left" color={c.income} light={c.incomeLight} />
            <KPICard label="MTD Expenses" value={expense} prev={lastMonth.expense} icon="arrow-up-right" color={c.expense} light={c.expenseLight} />
          </View>
          <View style={[styles.kpiGrid, { marginTop: 10 }]}>
            <KPICard label="Net Profit" value={profit} prev={lastMonth.income - lastMonth.expense} icon="trending-up" color={profit >= 0 ? c.primary : c.expense} light={profit >= 0 ? c.primaryLight : c.expenseLight} />
            <KPICard label="Wkly Avg Income" value={weeklyAvgIncome} prev={0} icon="calendar" color={c.accent} light={c.accentLight} hideTrend />
          </View>
          <View style={[styles.kpiGrid, { marginTop: 10 }]}>
            <View style={[kpiStyles.card, { flex: 1, backgroundColor: c.card, borderColor: c.border }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={[kpiStyles.iconBox, { backgroundColor: health >= 70 ? c.incomeLight : health >= 40 ? c.accentLight : c.expenseLight }]}>
                  <Feather name="activity" size={14} color={health >= 70 ? c.income : health >= 40 ? c.accent : c.expense} />
                </View>
                <View style={[kpiStyles.trendBadge, { backgroundColor: health >= 70 ? "#22C55E18" : "#F5A62318" }]}>
                  <Text style={[kpiStyles.trendText, { color: health >= 70 ? c.income : c.accent }]}>
                    {health >= 70 ? "Healthy" : health >= 40 ? "Fair" : "At Risk"}
                  </Text>
                </View>
              </View>
              <Text style={[kpiStyles.value, { color: health >= 70 ? c.income : health >= 40 ? c.accent : c.expense }]}>{health}<Text style={{ fontSize: 12 }}>/100</Text></Text>
              <Text style={[kpiStyles.label, { color: c.textMuted }]}>Business Health</Text>
            </View>
            {/* Suggestion card */}
            {(() => {
              const margin = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
              let suggestion = null;
              if (income === 0) suggestion = { icon: "plus-circle" as const, color: c.income, bg: c.incomeLight, text: "Record your first income to start tracking profitability." };
              else if (margin < 10) suggestion = { icon: "alert-triangle" as const, color: c.expense, bg: c.expenseLight, text: `Margin is ${margin}% — expenses are close to revenue. Review your top cost categories.` };
              else if (expense === 0) suggestion = { icon: "check-circle" as const, color: c.income, bg: c.incomeLight, text: "No expenses this month! Record any costs to get accurate profitability." };
              else if (margin >= 40) suggestion = { icon: "trending-up" as const, color: c.primary, bg: c.primaryLight, text: `${margin}% margin — great health! Consider reinvesting in growth.` };
              else suggestion = { icon: "info" as const, color: c.accent, bg: c.accentLight, text: `${margin}% margin this month. Weekly avg: ${fmtCompact(weeklyAvgIncome)}/wk.` };
              return suggestion ? (
                <View style={[kpiStyles.card, { flex: 1, backgroundColor: suggestion.bg, borderColor: suggestion.color + "44" }]}>
                  <Feather name={suggestion.icon} size={16} color={suggestion.color} style={{ marginBottom: 6 }} />
                  <Text style={{ fontSize: 11, color: suggestion.color, fontWeight: "600" as const, lineHeight: 16 }}>{suggestion.text}</Text>
                </View>
              ) : null;
            })()}
          </View>
        </View>

        {/* ── Cash Flow + Top Spend ──────────────────────────── */}
        <View style={[styles.section, { flexDirection: "row", gap: 10 }]}>
          <View style={[styles.card, { flex: 1.6 }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: c.text }]}>Cash Flow</Text>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: c.income }} />
                  <Text style={{ fontSize: 9, color: c.textMuted }}>In</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: c.expense }} />
                  <Text style={{ fontSize: 9, color: c.textMuted }}>Out</Text>
                </View>
              </View>
            </View>
            <Text style={[styles.cardSub, { color: c.textMuted }]}>Last 7 days</Text>
            <CashFlowChart income={weekly.income} expense={weekly.expense} labels={weekly.labels} />
          </View>
          <View style={[styles.card, { flex: 1 }]}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Top Spend</Text>
            <Text style={[styles.cardSub, { color: c.textMuted }]}>This month</Text>
            <View style={{ gap: 8, marginTop: 8 }}>
              {topCats.length === 0 ? (
                <Text style={[styles.cardSub, { color: c.textMuted, marginTop: 8 }]}>No data</Text>
              ) : topCats.map((cat) => (
                <View key={cat.category}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                    <Text style={{ fontSize: 10, color: c.textSecondary, flex: 1 }} numberOfLines={1}>{cat.category}</Text>
                    <Text style={{ fontSize: 10, color: c.textMuted }}>{cat.percent}%</Text>
                  </View>
                  <View style={{ height: 4, backgroundColor: c.cardElevated, borderRadius: 2 }}>
                    <View style={{ height: 4, width: `${cat.percent}%` as `${number}%`, backgroundColor: c.expense, borderRadius: 2, opacity: 0.7 }} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* ── Upcoming Obligations ───────────────────────────────── */}
        {upcoming.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>Upcoming Obligations</Text>
                {urgentCount > 0 && (
                  <View style={[styles.urgentBadge, { backgroundColor: c.expenseLight }]}>
                    <Text style={[styles.urgentText, { color: c.expense }]}>{urgentCount} urgent</Text>
                  </View>
                )}
              </View>
              <Pressable onPress={() => router.push("/more/recurring")}>
                <Text style={[styles.seeAll, { color: c.primary }]}>See all</Text>
              </Pressable>
            </View>
            <View style={[styles.card]}>
              {upcoming.slice(0, 5).map((item) => <ObligationRow key={item.id} item={item} />)}
            </View>
          </View>
        )}

        {/* ── Wallet Breakdown ────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>Wallets</Text>
            <Pressable onPress={() => router.push("/(tabs)/wallets")}>
              <Text style={[styles.seeAll, { color: c.primary }]}>Manage</Text>
            </Pressable>
          </View>
          <FlatList
            data={wallets}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(w) => w.id}
            renderItem={({ item }) => <WalletPill wallet={item} />}
            contentContainerStyle={{ gap: 10 }}
            scrollEnabled
          />
        </View>

        {/* ── Quick Actions ───────────────────────────────── */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Quick Actions</Text>
          <View style={styles.quickGrid}>
            {QUICK_ACTIONS.map((a) => (
              <Pressable key={a.label}
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] }]}
                onPress={() => {
                  Haptics.selectionAsync();
                  if (a.params) {
                    router.push({ pathname: a.route as never, params: a.params });
                  } else {
                    router.push(a.route as never);
                  }
                }}>
                <View style={[styles.quickIcon, { backgroundColor: a.color + "22" }]}>
                  <Feather name={a.icon as "plus-circle"} size={18} color={a.color} />
                </View>
                <Text style={[styles.quickLabel, { color: c.textSecondary }]}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* ── Recent Transactions ─────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>Recent Transactions</Text>
            <Pressable onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={[styles.seeAll, { color: c.primary }]}>See all</Text>
            </Pressable>
          </View>
          <View style={styles.card}>
            {recentTxs.map((tx) => <RecentTxRow key={tx.id} tx={tx} />)}
            {recentTxs.length === 0 && (
              <View style={{ alignItems: "center", padding: 20 }}>
                <Feather name="inbox" size={28} color={c.textMuted} />
                <Text style={[styles.cardSub, { color: c.textMuted, marginTop: 8 }]}>No transactions yet</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
      <NotificationsModal visible={showNotifications} onClose={() => setShowNotifications(false)} />
      <AIFloatingWidget bottomOffset={60} />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 16, paddingBottom: 10 },
    brandMark: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
    brandPlus: { fontSize: 22, fontWeight: "900" as const, lineHeight: 26 },
    brandName: { fontSize: 16, fontWeight: "800" as const, letterSpacing: -0.3 },
    branchLabel: { fontSize: 11, marginTop: 1 },
    datePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
    dateText: { fontSize: 11, fontWeight: "500" as const },
    iconBtn: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1 },
    notifDot: { position: "absolute", top: -3, right: -3, width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    notifCount: { fontSize: 9, fontWeight: "800" as const, color: "#fff" },
    greeting: { paddingHorizontal: 16, paddingBottom: 16 },
    greetingText: { fontSize: 14 },
    greetingName: { fontSize: 16, fontWeight: "700" as const },
    heroCard: { marginHorizontal: 16, borderRadius: 20, padding: 20, borderWidth: 1, marginBottom: 4 },
    heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 },
    heroLabel: { fontSize: 12, letterSpacing: 0.3, marginBottom: 6 },
    heroBalance: { fontSize: 32, fontWeight: "800" as const, letterSpacing: -0.5, marginBottom: 10 },
    ytdBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: "flex-start" as const },
    ytdText: { fontSize: 11, fontWeight: "600" as const },
    eyeBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    plStrip: { flexDirection: "row", paddingTop: 16, borderTopWidth: 1 },
    plItem: { flex: 1, gap: 6 },
    plDot: { width: 6, height: 6, borderRadius: 3 },
    plLabel: { fontSize: 11 },
    plValue: { fontSize: 13, fontWeight: "700" as const },
    plDivider: { width: 1, marginHorizontal: 10 },
    section: { paddingHorizontal: 16, marginTop: 18 },
    sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    sectionTitle: { fontSize: 15, fontWeight: "700" as const },
    seeAll: { fontSize: 13, fontWeight: "500" as const },
    urgentBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
    urgentText: { fontSize: 11, fontWeight: "600" as const },
    kpiGrid: { flexDirection: "row", gap: 10 },
    card: { backgroundColor: c.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: c.border },
    cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    cardTitle: { fontSize: 13, fontWeight: "700" as const },
    cardSub: { fontSize: 11, marginTop: 2, marginBottom: 8 },
    quickGrid: { flexDirection: "row", flexWrap: "wrap" as const, gap: 10 },
    quickItem: { width: "30%" as const, alignItems: "center" },
    quickIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 6 },
    quickLabel: { fontSize: 11, textAlign: "center" as const },
  });
}
