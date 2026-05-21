import { useAuth } from "@/contexts/AuthContext";
import { useData, type UpcomingPayment, type Wallet } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }
function fmtShort(n: number) {
  if (n >= 1000000) return `ETB ${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `ETB ${(n / 1000).toFixed(0)}K`;
  return `ETB ${n.toLocaleString()}`;
}

function BarChart({ income, expense, labels }: { income: number[]; expense: number[]; labels: string[] }) {
  const { c } = useTheme();
  const maxVal = Math.max(...income, ...expense, 1);
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4, height: 60, marginBottom: 8 }}>
        {income.map((val, i) => (
          <View key={i} style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 1 }}>
            <View style={{ flex: 1, height: Math.max(4, (val / maxVal) * 60), backgroundColor: c.income, borderRadius: 3, opacity: 0.85 }} />
            <View style={{ flex: 1, height: Math.max(4, (expense[i] / maxVal) * 60), backgroundColor: c.expense, borderRadius: 3, opacity: 0.65 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row" }}>
        {labels.map((l, i) => (
          <Text key={i} style={{ flex: 1, textAlign: "center", fontSize: 10, color: c.textMuted }}>{l}</Text>
        ))}
      </View>
    </View>
  );
}

function HealthCircle({ score }: { score: number }) {
  const { c } = useTheme();
  const color = score >= 70 ? c.income : score >= 40 ? c.accent : c.expense;
  const label = score >= 70 ? "Healthy" : score >= 40 ? "Fair" : "At Risk";
  return (
    <View style={{ alignItems: "center", justifyContent: "center", marginVertical: 4 }}>
      <View style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 6, borderColor: color + "44", alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: color, borderTopColor: "transparent", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color, textAlign: "center" }}>{score}%</Text>
          <Text style={{ fontSize: 9, color: color + "AA", textAlign: "center" }}>{label}</Text>
        </View>
      </View>
    </View>
  );
}

function WalletCarouselItem({ wallet, hidden }: { wallet: Wallet; hidden: boolean }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  return (
    <Pressable style={[styles.walletCard, { borderColor: wallet.color + "44" }]} onPress={() => router.push("/(tabs)/wallets")}>
      <View style={[styles.walletIcon, { backgroundColor: wallet.color + "22" }]}>
        <Feather name={wallet.icon as "credit-card"} size={18} color={wallet.color} />
      </View>
      <Text style={styles.walletName}>{wallet.name}</Text>
      <Text style={[styles.walletBalance, { color: wallet.color }]}>
        {hidden ? "•••••" : fmtShort(wallet.balance)}
      </Text>
    </Pressable>
  );
}

function UpcomingItem({ item }: { item: UpcomingPayment }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const typeColor = item.type === "equb" ? c.equb : item.type === "loan" ? c.loan : c.primary;
  const typeIcon = item.type === "equb" ? "users" : item.type === "loan" ? "trending-down" : "repeat";
  return (
    <View style={styles.upcomingItem}>
      <View style={[styles.upcomingIcon, { backgroundColor: typeColor + "22" }]}>
        <Feather name={typeIcon as "users"} size={16} color={typeColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.upcomingName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.upcomingDue}>{item.daysLeft === 0 ? "Due today" : `In ${item.daysLeft} days`}</Text>
      </View>
      <Text style={[styles.upcomingAmount, { color: typeColor }]}>{fmtShort(item.amount)}</Text>
    </View>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { c, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { user } = useAuth();
  const { wallets, getTotalBalance, getMonthlyIncome, getMonthlyExpense, getHealthScore, getWeeklyData, getUpcomingPayments } = useData();
  const [amountHidden, setAmountHidden] = useState(false);

  const total = getTotalBalance();
  const income = getMonthlyIncome();
  const expense = getMonthlyExpense();
  const profit = income - expense;
  const health = getHealthScore();
  const weekly = getWeeklyData();
  const upcoming = getUpcomingPayments();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const quickActions = [
    { icon: "plus", label: "Transaction", route: "/(tabs)/transactions", color: c.primary },
    { icon: "credit-card", label: "Wallet", route: "/(tabs)/wallets", color: c.transfer },
    { icon: "users", label: "Equb", route: "/(tabs)/equb", color: c.equb },
    { icon: "trending-down", label: "Loan", route: "/more/loans", color: c.loan },
    { icon: "target", label: "Goal", route: "/more/goals", color: c.accent },
    { icon: "repeat", label: "Recurring", route: "/more/recurring", color: c.income },
  ];

  const heroGradient: [string, string] = isDark ? ["#0D2A3D", "#0A1A2B"] : ["#E0F4F1", "#D6EEF8"];
  const heroBorderColor = isDark ? "#1E3A52" : c.border;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom) }}
      >
        <View style={[styles.header, { paddingTop: topPad + 12 }]}>
          <View>
            <Text style={styles.greeting}>Good {getGreeting()},</Text>
            <Text style={styles.userName}>{user?.name?.split(" ")[0] ?? "User"}</Text>
          </View>
          <Pressable style={[styles.notifBtn, { backgroundColor: c.card }]}>
            <Feather name="bell" size={20} color={c.textSecondary} />
          </Pressable>
        </View>

        <LinearGradient colors={heroGradient} style={[styles.heroCard, { borderColor: heroBorderColor }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={styles.heroLabel}>Total Balance</Text>
              <Text style={styles.heroAmount}>{amountHidden ? "ETB •••••" : fmt(total)}</Text>
              <View style={[styles.profitBadge, { backgroundColor: profit >= 0 ? c.incomeLight : c.expenseLight }]}>
                <Feather name={profit >= 0 ? "trending-up" : "trending-down"} size={12} color={profit >= 0 ? c.income : c.expense} />
                <Text style={[styles.profitText, { color: profit >= 0 ? c.income : c.expense }]}>
                  {profit >= 0 ? "+" : ""}{fmtShort(Math.abs(profit))} this month
                </Text>
              </View>
            </View>
            <Pressable onPress={() => { setAmountHidden(!amountHidden); Haptics.selectionAsync(); }} style={styles.eyeToggle}>
              <Feather name={amountHidden ? "eye-off" : "eye"} size={20} color={c.textSecondary} />
            </Pressable>
          </View>
          <View style={[styles.heroStats, { borderTopColor: c.border + "44" }]}>
            <View style={styles.heroStat}>
              <View style={[styles.heroStatDot, { backgroundColor: c.incomeLight }]}>
                <Feather name="arrow-down-left" size={12} color={c.income} />
              </View>
              <View>
                <Text style={styles.heroStatLabel}>Income</Text>
                <Text style={[styles.heroStatValue, { color: c.income }]}>{amountHidden ? "•••••" : fmtShort(income)}</Text>
              </View>
            </View>
            <View style={[styles.heroDivider, { backgroundColor: c.border + "44" }]} />
            <View style={styles.heroStat}>
              <View style={[styles.heroStatDot, { backgroundColor: c.expenseLight }]}>
                <Feather name="arrow-up-right" size={12} color={c.expense} />
              </View>
              <View>
                <Text style={styles.heroStatLabel}>Expense</Text>
                <Text style={[styles.heroStatValue, { color: c.expense }]}>{amountHidden ? "•••••" : fmtShort(expense)}</Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickGrid}>
            {quickActions.map((a) => (
              <Pressable
                key={a.label}
                style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] }]}
                onPress={() => { Haptics.selectionAsync(); router.push(a.route as never); }}
              >
                <View style={[styles.quickIcon, { backgroundColor: a.color + "22" }]}>
                  <Feather name={a.icon as "plus"} size={18} color={a.color} />
                </View>
                <Text style={styles.quickLabel}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Wallets</Text>
            <Pressable onPress={() => router.push("/(tabs)/wallets")}>
              <Text style={[styles.seeAll, { color: c.primary }]}>See all</Text>
            </Pressable>
          </View>
          <FlatList
            data={wallets}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(w) => w.id}
            renderItem={({ item }) => <WalletCarouselItem wallet={item} hidden={amountHidden} />}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
            style={{ marginHorizontal: -16 }}
          />
        </View>

        <View style={[styles.section, { flexDirection: "row", gap: 12 }]}>
          <View style={[styles.card, { flex: 1.1 }]}>
            <Text style={styles.cardTitle}>Business Health</Text>
            <HealthCircle score={health} />
          </View>
          <View style={[styles.card, { flex: 1.9 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
              <Text style={styles.cardTitle}>7-Day Activity</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c.income }} />
                  <Text style={{ fontSize: 9, color: c.textMuted }}>In</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c.expense }} />
                  <Text style={{ fontSize: 9, color: c.textMuted }}>Out</Text>
                </View>
              </View>
            </View>
            <BarChart income={weekly.income} expense={weekly.expense} labels={weekly.labels} />
          </View>
        </View>

        {upcoming.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Upcoming Payments</Text>
            <View style={styles.card}>
              {upcoming.slice(0, 4).map((item) => (
                <UpcomingItem key={item.id} item={item} />
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, paddingBottom: 16 },
    greeting: { fontSize: 13, color: c.textSecondary },
    userName: { fontSize: 22, fontWeight: "700" as const, color: c.text, marginTop: 2 },
    notifBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    heroCard: { marginHorizontal: 16, borderRadius: 20, padding: 20, marginBottom: 8, borderWidth: 1 },
    heroLabel: { fontSize: 13, color: c.textSecondary, marginBottom: 4 },
    heroAmount: { fontSize: 30, fontWeight: "800" as const, color: c.text, letterSpacing: -0.5, marginBottom: 10 },
    profitBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: "flex-start" as const },
    profitText: { fontSize: 12, fontWeight: "600" as const },
    eyeToggle: { padding: 8 },
    heroStats: { flexDirection: "row", marginTop: 20, paddingTop: 16, borderTopWidth: 1 },
    heroStat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
    heroStatDot: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    heroStatLabel: { fontSize: 11, color: c.textMuted },
    heroStatValue: { fontSize: 14, fontWeight: "700" as const, marginTop: 1 },
    heroDivider: { width: 1, marginHorizontal: 12 },
    section: { paddingHorizontal: 16, marginTop: 20 },
    sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
    sectionTitle: { fontSize: 16, fontWeight: "700" as const, color: c.text, marginBottom: 12 },
    seeAll: { fontSize: 13 },
    quickGrid: { flexDirection: "row", flexWrap: "wrap" as const, gap: 10 },
    quickBtn: { alignItems: "center", width: "29%" as const },
    quickIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 6 },
    quickLabel: { fontSize: 11, color: c.textSecondary, textAlign: "center" as const },
    card: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border },
    cardTitle: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 12 },
    walletCard: { backgroundColor: c.card, borderRadius: 16, padding: 14, width: 130, borderWidth: 1, borderColor: c.border },
    walletIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 10 },
    walletName: { fontSize: 12, color: c.textSecondary, marginBottom: 4 },
    walletBalance: { fontSize: 14, fontWeight: "700" as const },
    upcomingItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border + "66" },
    upcomingIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    upcomingName: { fontSize: 14, fontWeight: "600" as const, color: c.text },
    upcomingDue: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    upcomingAmount: { fontSize: 14, fontWeight: "700" as const },
  });
}
