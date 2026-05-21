import { useData } from "@/contexts/DataContext";
import colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const c = colors.dark;
function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const { transactions, wallets } = useData();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear] = useState(now.getFullYear());

  const monthTxs = useMemo(() => {
    return transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    });
  }, [transactions, selectedMonth, selectedYear]);

  const income = monthTxs.filter((t) => t.type === "income" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0);
  const expense = monthTxs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring").reduce((s, t) => s + t.amount, 0);
  const profit = income - expense;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    monthTxs.forEach((t) => {
      if (!map[t.category]) map[t.category] = { income: 0, expense: 0 };
      if (t.type === "income" || t.type === "equb_payout") map[t.category].income += t.amount;
      else if (t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment") map[t.category].expense += t.amount;
    });
    return Object.entries(map).map(([cat, vals]) => ({ cat, ...vals })).sort((a, b) => (b.income + b.expense) - (a.income + a.expense));
  }, [monthTxs]);

  const totalBalance = wallets.reduce((s, w) => s + w.balance, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 + (Platform.OS === "web" ? 34 : insets.bottom) }}>
        {/* Month selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {MONTHS.map((m, i) => (
            <Pressable key={m} onPress={() => setSelectedMonth(i)}
              style={[styles.monthChip, selectedMonth === i && styles.monthChipActive]}>
              <Text style={[styles.monthChipText, selectedMonth === i && styles.monthChipTextActive]}>{m}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Summary Cards */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{MONTHS[selectedMonth]} {selectedYear} Summary</Text>
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { borderColor: c.income + "44" }]}>
              <View style={[styles.statIcon, { backgroundColor: c.incomeLight }]}>
                <Feather name="arrow-down-left" size={16} color={c.income} />
              </View>
              <Text style={styles.statLabel}>Income</Text>
              <Text style={[styles.statValue, { color: c.income }]}>{fmt(income)}</Text>
            </View>
            <View style={[styles.statCard, { borderColor: c.expense + "44" }]}>
              <View style={[styles.statIcon, { backgroundColor: c.expenseLight }]}>
                <Feather name="arrow-up-right" size={16} color={c.expense} />
              </View>
              <Text style={styles.statLabel}>Expense</Text>
              <Text style={[styles.statValue, { color: c.expense }]}>{fmt(expense)}</Text>
            </View>
            <View style={[styles.statCard, { borderColor: (profit >= 0 ? c.primary : c.expense) + "44", flex: 2 }]}>
              <View style={[styles.statIcon, { backgroundColor: (profit >= 0 ? c.primaryLight : c.expenseLight) }]}>
                <Feather name={profit >= 0 ? "trending-up" : "trending-down"} size={16} color={profit >= 0 ? c.primary : c.expense} />
              </View>
              <Text style={styles.statLabel}>Net Profit</Text>
              <Text style={[styles.statValue, { color: profit >= 0 ? c.primary : c.expense }]}>{profit >= 0 ? "+" : ""}{fmt(profit)}</Text>
            </View>
          </View>
        </View>

        {/* Wallet Balances */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Wallet Balances</Text>
          <View style={styles.card}>
            {wallets.map((w, i) => (
              <View key={w.id} style={[styles.walletRow, i < wallets.length - 1 && styles.rowDivider]}>
                <View style={[styles.walletDot, { backgroundColor: w.color }]} />
                <Text style={styles.walletRowName}>{w.name}</Text>
                <View style={{ flex: 1 }}>
                  <View style={styles.walletBar}>
                    <View style={[styles.walletBarFill, { width: `${Math.min((w.balance / totalBalance) * 100, 100)}%` as `${number}%`, backgroundColor: w.color }]} />
                  </View>
                </View>
                <Text style={[styles.walletRowAmt, { color: w.color }]}>{fmt(w.balance)}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Category Breakdown */}
        {categoryBreakdown.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>By Category</Text>
            <View style={styles.card}>
              {categoryBreakdown.map((item, i) => (
                <View key={item.cat} style={[styles.catRow, i < categoryBreakdown.length - 1 && styles.rowDivider]}>
                  <Text style={styles.catName}>{item.cat}</Text>
                  <View style={styles.catAmounts}>
                    {item.income > 0 && <Text style={[styles.catAmt, { color: c.income }]}>+{fmt(item.income)}</Text>}
                    {item.expense > 0 && <Text style={[styles.catAmt, { color: c.expense }]}>-{fmt(item.expense)}</Text>}
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {monthTxs.length === 0 && (
          <View style={styles.empty}>
            <Feather name="bar-chart-2" size={40} color={c.textMuted} />
            <Text style={styles.emptyText}>No transactions in {MONTHS[selectedMonth]}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  monthScroll: { marginBottom: 4 },
  monthChip: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.card, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  monthChipActive: { backgroundColor: c.primaryLight, borderColor: c.primary },
  monthChipText: { fontSize: 13, color: c.textSecondary },
  monthChipTextActive: { color: c.primary, fontWeight: "600" as const },
  section: { paddingHorizontal: 16, marginTop: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "700" as const, color: c.text, marginBottom: 12 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap" as const, gap: 10 },
  statCard: { flex: 1, minWidth: "45%" as const, backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1 },
  statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  statLabel: { fontSize: 12, color: c.textSecondary },
  statValue: { fontSize: 15, fontWeight: "800" as const, marginTop: 4 },
  card: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border },
  walletRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: c.border + "44" },
  walletDot: { width: 10, height: 10, borderRadius: 5 },
  walletRowName: { fontSize: 13, color: c.text, width: 70 },
  walletBar: { height: 6, backgroundColor: c.cardElevated, borderRadius: 3, overflow: "hidden" },
  walletBarFill: { height: 6, borderRadius: 3 },
  walletRowAmt: { fontSize: 13, fontWeight: "700" as const, width: 90, textAlign: "right" as const },
  catRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10 },
  catName: { fontSize: 14, color: c.text, flex: 1 },
  catAmounts: { flexDirection: "row", gap: 10 },
  catAmt: { fontSize: 13, fontWeight: "700" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
});
