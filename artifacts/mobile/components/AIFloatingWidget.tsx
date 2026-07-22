import { useData } from "@/contexts/DataContext";
import { useTheme } from "@/contexts/ThemeContext";
import { formatEthiopian } from "@/utils/ethiopianCalendar";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Message = { id: string; role: "user" | "assistant"; text: string; ts: number };

const SUGGESTIONS = [
  "Financial summary",
  "Total balance",
  "This month spending",
  "Outstanding loans",
  "Receivables",
];

function buildSnapshot(data: ReturnType<typeof useData>) {
  const { wallets, loans, equbs, recurringPayments, assets, goals, receivables,
    getMonthlyIncome, getMonthlyExpense, getYearToDate, getTotalBalance, getTopCategories, getHealthScore } = data;
  const totalBalance = getTotalBalance();
  const monthlyIncome = getMonthlyIncome();
  const monthlyExpense = getMonthlyExpense();
  const ytd = getYearToDate();
  const topCats = getTopCategories(5);
  const activeLoans = loans.filter((l) => l.active);
  const outstandingRec = receivables.filter((r) => r.status === "outstanding" || r.status === "partial");
  return {
    totalBalance, monthlyIncome, monthlyExpense, ytd, topCats,
    healthScore: getHealthScore(),
    walletCount: wallets.length,
    wallets: wallets.map((w) => ({ name: w.name, balance: w.balance })),
    activeLoans: activeLoans.length,
    totalLoanOutstanding: activeLoans.reduce((s, l) => s + l.remaining, 0),
    recentLoans: activeLoans.slice(0, 3).map((l) => ({ lender: l.lender, remaining: l.remaining, dueDate: l.dueDate })),
    activeEqubs: equbs.filter((e) => e.active).length,
    assetCount: assets.length,
    totalAssetValue: assets.reduce((s, a) => s + a.value, 0),
    goalCount: goals.length,
    completedGoals: goals.filter((g) => g.completed).length,
    outstandingReceivables: outstandingRec.length,
    totalReceivableAmount: outstandingRec.reduce((s, r) => s + r.outstanding, 0),
    recurringCount: recurringPayments.filter((r) => r.active).length,
  };
}

function generateResponse(userMsg: string, snapshot: ReturnType<typeof buildSnapshot>): string {
  const q = userMsg.toLowerCase();
  const fmt = (n: number) => `ETB ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

  if (q.includes("balance") || q.includes("cash") || q.includes("total")) {
    let r = `Total across ${snapshot.walletCount} wallet${snapshot.walletCount !== 1 ? "s" : ""}: **${fmt(snapshot.totalBalance)}**\n`;
    if (snapshot.wallets.length) r += "\n" + snapshot.wallets.map((w) => `• ${w.name}: ${fmt(w.balance)}`).join("\n");
    return r;
  }
  if (q.includes("spend") || q.includes("expense") || q.includes("cost")) {
    const profit = snapshot.monthlyIncome - snapshot.monthlyExpense;
    let r = `This month: spent **${fmt(snapshot.monthlyExpense)}**, earned ${fmt(snapshot.monthlyIncome)}\nNet: **${profit >= 0 ? "+" : ""}${fmt(profit)}**`;
    if (snapshot.topCats.length) r += "\n\nTop categories:\n" + snapshot.topCats.map((c) => `• ${c.category}: ${fmt(c.amount)}`).join("\n");
    return r;
  }
  if (q.includes("income") || q.includes("earn") || q.includes("revenue")) {
    const diff = snapshot.monthlyIncome - snapshot.monthlyExpense;
    return `This month's income: **${fmt(snapshot.monthlyIncome)}**\nExpenses: ${fmt(snapshot.monthlyExpense)}\nNet: **${diff >= 0 ? "+" : ""}${fmt(diff)}**\nYTD income: ${fmt(snapshot.ytd.income)}`;
  }
  if (q.includes("loan") || q.includes("borrow") || q.includes("debt")) {
    if (snapshot.activeLoans === 0) return "No active loans. Your books are clean!";
    let r = `**${snapshot.activeLoans} active loan${snapshot.activeLoans !== 1 ? "s" : ""}** — outstanding: **${fmt(snapshot.totalLoanOutstanding)}**\n\n`;
    r += snapshot.recentLoans.map((l) => `• ${l.lender}: ${fmt(l.remaining)} — due ${formatEthiopian(l.dueDate)}`).join("\n");
    return r;
  }
  if (q.includes("receiv") || q.includes("owe") || q.includes("customer")) {
    if (snapshot.outstandingReceivables === 0) return "No outstanding receivables — all collected!";
    return `**${snapshot.outstandingReceivables} customer${snapshot.outstandingReceivables !== 1 ? "s" : ""}** owe **${fmt(snapshot.totalReceivableAmount)}** total.`;
  }
  if (q.includes("equb")) {
    return snapshot.activeEqubs === 0 ? "No active equbs." : `**${snapshot.activeEqubs} active equb${snapshot.activeEqubs !== 1 ? "s" : ""}** running.`;
  }
  if (q.includes("asset")) {
    return snapshot.assetCount === 0 ? "No assets recorded." : `**${snapshot.assetCount} asset${snapshot.assetCount !== 1 ? "s" : ""}** — book value: **${fmt(snapshot.totalAssetValue)}**`;
  }
  if (q.includes("health") || q.includes("score")) {
    const label = snapshot.healthScore >= 80 ? "Excellent" : snapshot.healthScore >= 60 ? "Good" : snapshot.healthScore >= 40 ? "Fair" : "Needs attention";
    return `Financial health: **${snapshot.healthScore}/100** — ${label}`;
  }
  if (q.includes("goal")) {
    return snapshot.goalCount === 0 ? "No goals set." : `**${snapshot.goalCount} goal${snapshot.goalCount !== 1 ? "s" : ""}** — ${snapshot.completedGoals} completed.`;
  }
  if (q.includes("summary") || q.includes("overview") || q.includes("status") || q.includes("how")) {
    const profit = snapshot.monthlyIncome - snapshot.monthlyExpense;
    return [
      `**PlusZone Summary**`,
      `💰 Cash: **${fmt(snapshot.totalBalance)}** (${snapshot.walletCount} wallets)`,
      `📈 Month: Income ${fmt(snapshot.monthlyIncome)} · Expenses ${fmt(snapshot.monthlyExpense)} · Net **${profit >= 0 ? "+" : ""}${fmt(profit)}**`,
      `📊 YTD profit: ${fmt(snapshot.ytd.profit)}`,
      snapshot.activeLoans > 0 ? `💳 Loans: ${snapshot.activeLoans} · ${fmt(snapshot.totalLoanOutstanding)} owed` : null,
      snapshot.outstandingReceivables > 0 ? `📥 Receivables: ${fmt(snapshot.totalReceivableAmount)} pending` : null,
      `🏥 Health: **${snapshot.healthScore}/100**`,
    ].filter(Boolean).join("\n");
  }
  return `I can answer questions about your balances, income, expenses, loans, receivables, equbs, assets, and goals. Try one of the suggestions above!`;
}

function renderMarkdown(text: string, textColor: string, mutedColor: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={{ fontSize: 13, lineHeight: 20, color: mutedColor }}>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**")
          ? <Text key={i} style={{ fontWeight: "700", color: textColor }}>{part.slice(2, -2)}</Text>
          : <Text key={i}>{part}</Text>
      )}
    </Text>
  );
}

export default function AIFloatingWidget({ bottomOffset }: { bottomOffset?: number }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const data = useData();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { id: "0", role: "assistant", text: "Hi! I have read-only access to your financial data. Ask me anything about your balances, spending, loans, or overall summary.", ts: Date.now() },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<FlatList>(null);
  const snapshot = useMemo(() => buildSnapshot(data), [data]);
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const fabBottom = (bottomOffset ?? 80) + botPad;

  const send = useCallback((text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg) return;
    Haptics.selectionAsync();
    const userMsg: Message = { id: Date.now().toString(), role: "user", text: msg, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setTimeout(() => {
      const reply = generateResponse(msg, snapshot);
      setMessages((prev) => [...prev, { id: Date.now().toString() + "r", role: "assistant", text: reply, ts: Date.now() }]);
      setLoading(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }, 420);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
  }, [input, snapshot]);

  return (
    <>
      {/* FAB */}
      <Pressable
        onPress={() => { Haptics.selectionAsync(); setOpen(true); }}
        style={[styles.fab, { bottom: fabBottom, backgroundColor: c.primary }]}
      >
        <Feather name="cpu" size={22} color={c.primaryForeground} />
      </Pressable>

      {/* Chat Sheet */}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={[styles.sheet, { backgroundColor: c.card }]}
        >
          {/* Header */}
          <View style={[styles.handle, { backgroundColor: c.border }]} />
          <View style={[styles.header, { borderBottomColor: c.border }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={[styles.aiDot, { backgroundColor: c.primaryLight }]}>
                <Feather name="cpu" size={14} color={c.primary} />
              </View>
              <View>
                <Text style={[styles.headerTitle, { color: c.text }]}>AI Assistant</Text>
                <Text style={[styles.headerSub, { color: c.textMuted }]}>Read-only financial queries</Text>
              </View>
            </View>
            <Pressable onPress={() => setOpen(false)}>
              <Feather name="x" size={20} color={c.textSecondary} />
            </Pressable>
          </View>

          {/* Suggestions */}
          {messages.length <= 1 && (
            <View style={styles.suggestions}>
              {SUGGESTIONS.map((s) => (
                <Pressable key={s} onPress={() => send(s)}
                  style={[styles.suggestionChip, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
                  <Text style={[styles.suggestionText, { color: c.textSecondary }]}>{s}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Messages */}
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 12, gap: 10 }}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
            renderItem={({ item: m }) => (
              <View style={[
                styles.bubble,
                m.role === "user"
                  ? [styles.userBubble, { backgroundColor: c.primary }]
                  : [styles.aiBubble, { backgroundColor: c.cardElevated, borderColor: c.border }]
              ]}>
                {m.role === "assistant"
                  ? renderMarkdown(m.text, c.text, c.textSecondary)
                  : <Text style={[styles.userText, { color: c.primaryForeground }]}>{m.text}</Text>}
              </View>
            )}
            ListFooterComponent={loading ? (
              <View style={[styles.aiBubble, styles.bubble, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>Thinking…</Text>
              </View>
            ) : null}
          />

          {/* Input */}
          <View style={[styles.inputRow, { borderTopColor: c.border, paddingBottom: botPad > 0 ? botPad : 12 }]}>
            <TextInput
              style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
              value={input}
              onChangeText={setInput}
              placeholder="Ask about your finances…"
              placeholderTextColor={c.textMuted}
              onSubmitEditing={() => send()}
              returnKeyType="send"
            />
            <Pressable onPress={() => send()} style={[styles.sendBtn, { backgroundColor: c.primary }]}>
              <Feather name="send" size={16} color={c.primaryForeground} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: { position: "absolute", right: 20, width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  overlay: { flex: 1, backgroundColor: "#00000055" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "75%", minHeight: 400 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 10, marginBottom: 8 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 15, fontWeight: "700" },
  headerSub: { fontSize: 11, marginTop: 1 },
  aiDot: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 12, paddingTop: 10 },
  suggestionChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  suggestionText: { fontSize: 12 },
  bubble: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, maxWidth: "88%" },
  userBubble: { alignSelf: "flex-end", borderBottomRightRadius: 4 },
  aiBubble: { alignSelf: "flex-start", borderBottomLeftRadius: 4, borderWidth: 1 },
  userText: { fontSize: 13, lineHeight: 20 },
  inputRow: { flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1 },
  input: { flex: 1, height: 44, borderRadius: 12, paddingHorizontal: 14, fontSize: 14, borderWidth: 1 },
  sendBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
