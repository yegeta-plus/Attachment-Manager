import { useData } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { formatEthiopian } from "@/utils/ethiopianCalendar";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  FlatList, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Message = { id: string; role: "user" | "assistant"; text: string; ts: number };

const SUGGESTIONS = [
  "What is my total cash balance?",
  "How much did I spend this month?",
  "What loans are outstanding?",
  "Which category had the most spending?",
  "How many active equbs do I have?",
  "What receivables are outstanding?",
  "Give me a financial summary",
];

function buildSnapshot(data: ReturnType<typeof useData>) {
  const { wallets, transactions, loans, equbs, recurringPayments, assets, goals, receivables, getMonthlyIncome, getMonthlyExpense, getYearToDate, getTotalBalance, getTopCategories, getHealthScore } = data;
  const now = new Date();
  const totalBalance = getTotalBalance();
  const monthlyIncome = getMonthlyIncome();
  const monthlyExpense = getMonthlyExpense();
  const ytd = getYearToDate();
  const topCats = getTopCategories(5);
  const activeLoans = loans.filter((l) => l.active);
  const activeEqubs = equbs.filter((e) => e.active);
  const outstandingRec = receivables.filter((r) => r.status === "outstanding" || r.status === "partial");
  const healthScore = getHealthScore();

  return {
    totalBalance, monthlyIncome, monthlyExpense, ytd, topCats, healthScore,
    walletCount: wallets.length,
    wallets: wallets.map((w) => ({ name: w.name, balance: w.balance, type: w.type })),
    transactionCount: transactions.length,
    activeLoans: activeLoans.length,
    totalLoanOutstanding: activeLoans.reduce((s, l) => s + l.remaining, 0),
    activeEqubs: activeEqubs.length,
    assetCount: assets.length,
    totalAssetValue: assets.reduce((s, a) => s + a.value, 0),
    goalCount: goals.length,
    completedGoals: goals.filter((g) => g.completed).length,
    outstandingReceivables: outstandingRec.length,
    totalReceivableAmount: outstandingRec.reduce((s, r) => s + r.outstanding, 0),
    recurringCount: recurringPayments.filter((r) => r.active).length,
    recentLoans: activeLoans.slice(0, 3).map((l) => ({ lender: l.lender, remaining: l.remaining, dueDate: l.dueDate })),
  };
}

function generateResponse(userMsg: string, snapshot: ReturnType<typeof buildSnapshot>): string {
  const q = userMsg.toLowerCase();
  const fmt = (n: number) => `ETB ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

  if (q.includes("balance") || q.includes("cash") || q.includes("total")) {
    let resp = `Your total cash balance across ${snapshot.walletCount} wallet${snapshot.walletCount !== 1 ? "s" : ""} is **${fmt(snapshot.totalBalance)}**.\n\n`;
    if (snapshot.wallets.length > 0) {
      resp += "Breakdown:\n" + snapshot.wallets.map((w) => `• ${w.name}: ${fmt(w.balance)}`).join("\n");
    }
    return resp;
  }

  if (q.includes("spend") || q.includes("expense") || q.includes("cost")) {
    let resp = `This month you spent **${fmt(snapshot.monthlyExpense)}** against income of **${fmt(snapshot.monthlyIncome)}**.\n`;
    const profit = snapshot.monthlyIncome - snapshot.monthlyExpense;
    resp += `Net: **${profit >= 0 ? "+" : ""}${fmt(profit)}** ${profit >= 0 ? "profit" : "loss"}.`;
    if (snapshot.topCats.length > 0) {
      resp += "\n\nTop spending categories:\n" + snapshot.topCats.map((c) => `• ${c.category}: ${fmt(c.amount)} (${c.percent}%)`).join("\n");
    }
    return resp;
  }

  if (q.includes("income") || q.includes("revenue") || q.includes("earn")) {
    const diff = snapshot.monthlyIncome - snapshot.monthlyExpense;
    return `This month's income is **${fmt(snapshot.monthlyIncome)}**.\nExpenses: ${fmt(snapshot.monthlyExpense)}\nNet: **${diff >= 0 ? "+" : ""}${fmt(diff)}**\n\nYear to date income: ${fmt(snapshot.ytd.income)} | Expenses: ${fmt(snapshot.ytd.expense)}`;
  }

  if (q.includes("loan") || q.includes("borrow") || q.includes("debt")) {
    if (snapshot.activeLoans === 0) return "You have no active loans. Your books are clean!";
    let resp = `You have **${snapshot.activeLoans} active loan${snapshot.activeLoans !== 1 ? "s" : ""}** with a total outstanding of **${fmt(snapshot.totalLoanOutstanding)}**.\n\n`;
    if (snapshot.recentLoans.length > 0) {
      resp += "Details:\n" + snapshot.recentLoans.map((l) => `• ${l.lender}: ${fmt(l.remaining)} — due ${formatEthiopian(l.dueDate)}`).join("\n");
    }
    return resp;
  }

  if (q.includes("equb") || q.includes("savings circle") || q.includes("iqub")) {
    if (snapshot.activeEqubs === 0) return "No active equbs at the moment.";
    return `You have **${snapshot.activeEqubs} active equb${snapshot.activeEqubs !== 1 ? "s" : ""}** running. Check the Equb module for round due dates and contribution details.`;
  }

  if (q.includes("asset") || q.includes("inventory") || q.includes("property")) {
    if (snapshot.assetCount === 0) return "No assets recorded yet. Use the Assets module to track your business inventory and equipment.";
    return `You have **${snapshot.assetCount} asset${snapshot.assetCount !== 1 ? "s" : ""}** with a combined book value of **${fmt(snapshot.totalAssetValue)}**.`;
  }

  if (q.includes("receiv") || q.includes("owe") || q.includes("customer")) {
    if (snapshot.outstandingReceivables === 0) return "No outstanding receivables. All customer payments are collected.";
    return `**${snapshot.outstandingReceivables} customer${snapshot.outstandingReceivables !== 1 ? "s" : ""}** owe you a total of **${fmt(snapshot.totalReceivableAmount)}**. Open the Receivables module to record collections.`;
  }

  if (q.includes("category") || q.includes("categories") || q.includes("most")) {
    if (snapshot.topCats.length === 0) return "No expenses recorded this month yet.";
    return `This month's top expense categories:\n\n${snapshot.topCats.map((c, i) => `${i + 1}. **${c.category}**: ${fmt(c.amount)} (${c.percent}%)`).join("\n")}`;
  }

  if (q.includes("goal") || q.includes("target")) {
    if (snapshot.goalCount === 0) return "No goals set yet. Use the Goals module to track your business targets.";
    return `You have **${snapshot.goalCount} goal${snapshot.goalCount !== 1 ? "s" : ""}** set, of which **${snapshot.completedGoals}** ${snapshot.completedGoals === 1 ? "is" : "are"} completed.`;
  }

  if (q.includes("health") || q.includes("score") || q.includes("how am i") || q.includes("how are we")) {
    const label = snapshot.healthScore >= 80 ? "Excellent" : snapshot.healthScore >= 60 ? "Good" : snapshot.healthScore >= 40 ? "Fair" : snapshot.healthScore > 0 ? "Needs attention" : "No data yet";
    return `Your financial health score is **${snapshot.healthScore}/100** — ${label}.\n\nThis is based on your profit ratio this month and total wallet balance relative to an ETB 500K benchmark.`;
  }

  if (q.includes("summary") || q.includes("overview") || q.includes("how") || q.includes("status")) {
    const profit = snapshot.monthlyIncome - snapshot.monthlyExpense;
    return [
      `**PlusZone Financial Summary**\n`,
      `💰 Cash: **${fmt(snapshot.totalBalance)}** across ${snapshot.walletCount} wallets`,
      `📈 This month: Income ${fmt(snapshot.monthlyIncome)} · Expenses ${fmt(snapshot.monthlyExpense)} · Net **${profit >= 0 ? "+" : ""}${fmt(profit)}**`,
      `📊 Year to date: Income ${fmt(snapshot.ytd.income)} · Profit ${fmt(snapshot.ytd.profit)}`,
      snapshot.activeLoans > 0 ? `💳 Loans: ${snapshot.activeLoans} active · ${fmt(snapshot.totalLoanOutstanding)} owed` : null,
      snapshot.activeEqubs > 0 ? `🤝 Equbs: ${snapshot.activeEqubs} running` : null,
      snapshot.outstandingReceivables > 0 ? `📥 Receivables: ${fmt(snapshot.totalReceivableAmount)} uncollected` : null,
      `🏥 Health score: **${snapshot.healthScore}/100**`,
    ].filter(Boolean).join("\n");
  }

  if (q.includes("recurring") || q.includes("scheduled") || q.includes("bill")) {
    if (snapshot.recurringCount === 0) return "No active recurring payments scheduled.";
    return `You have **${snapshot.recurringCount} active recurring payment${snapshot.recurringCount !== 1 ? "s" : ""}**. Check the Calendar module to see upcoming due dates.`;
  }

  return `I can help you understand your financial position. Here are some things you can ask:\n\n${SUGGESTIONS.map((s) => `• ${s}`).join("\n")}\n\nI can access real-time summaries of your balances, income, expenses, loans, equbs, receivables, assets, and goals — but I cannot create or modify any records. For that, use the relevant module.`;
}

function renderMarkdown(text: string, c: ReturnType<typeof useTheme>["c"]) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <Text key={i} style={{ fontWeight: "700" as const, color: c.text }}>{part.slice(2, -2)}</Text>;
    }
    return <Text key={i}>{part}</Text>;
  });
}

export default function AIAssistantScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const data = useData();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [messages, setMessages] = useState<Message[]>([
    { id: "0", role: "assistant", text: "Hello! I am your PlusZone Finance Assistant. I have read-only access to a summary of your financial data and can answer questions about your cash position, spending, loans, equbs, receivables, and more.\n\nI cannot create, edit, or delete any records — for those actions, use the relevant module.", ts: Date.now() },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<FlatList>(null);

  const snapshot = useMemo(() => buildSnapshot(data), [data]);

  const send = useCallback(() => {
    const text = input.trim();
    if (!text) return;
    Haptics.selectionAsync();
    const userMsg: Message = { id: Date.now().toString(), role: "user", text, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setTimeout(() => {
      const resp = generateResponse(text, snapshot);
      const assistantMsg: Message = { id: (Date.now() + 1).toString(), role: "assistant", text: resp, ts: Date.now() };
      setMessages((prev) => [...prev, assistantMsg]);
      setLoading(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }, 600);
  }, [input, snapshot]);

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === "user";
    return (
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble, { backgroundColor: isUser ? c.primary : c.card, borderColor: isUser ? c.primary : c.border }]}>
        {!isUser && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <View style={[styles.botIcon, { backgroundColor: c.primaryLight }]}>
              <Feather name="cpu" size={12} color={c.primary} />
            </View>
            <Text style={{ color: c.primary, fontSize: 11, fontWeight: "700" as const }}>AI Assistant</Text>
          </View>
        )}
        <Text style={[styles.bubbleText, { color: isUser ? c.background : c.text }]}>
          {renderMarkdown(item.text, c)}
        </Text>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={c.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.text }]}>AI Assistant</Text>
          <Text style={{ color: c.textMuted, fontSize: 12 }}>Read-only · Cannot modify records</Text>
        </View>
        <View style={[styles.botBadge, { backgroundColor: c.primaryLight }]}>
          <Feather name="cpu" size={16} color={c.primary} />
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }} keyboardVerticalOffset={topPad}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 16 }}
          onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
          ListFooterComponent={loading ? (
            <View style={[styles.bubble, styles.assistantBubble, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={{ color: c.textMuted, fontStyle: "italic" as const }}>Thinking…</Text>
            </View>
          ) : null}
        />

        <View style={[styles.suggestions]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 8 }}>
            {SUGGESTIONS.slice(0, 4).map((s) => (
              <Pressable key={s} onPress={() => { setInput(s); }} style={[styles.suggestionChip, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={{ color: c.textSecondary, fontSize: 12 }}>{s}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={[styles.inputRow, { backgroundColor: c.card, borderTopColor: c.border, paddingBottom: Platform.OS === "ios" ? insets.bottom : 12 }]}>
          <TextInput
            style={[styles.input, { backgroundColor: c.cardElevated, borderColor: c.border, color: c.text }]}
            value={input}
            onChangeText={setInput}
            placeholder="Ask about your finances..."
            placeholderTextColor={c.textMuted}
            multiline
            maxLength={300}
            onSubmitEditing={send}
          />
          <Pressable onPress={send} disabled={!input.trim() || loading} style={[styles.sendBtn, { backgroundColor: input.trim() ? c.primary : c.cardElevated }]}>
            <Feather name="send" size={18} color={input.trim() ? c.background : c.textMuted} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
    backBtn: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
    title: { fontSize: 20, fontWeight: "800" as const },
    botBadge: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    botIcon: { width: 22, height: 22, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    bubble: { borderRadius: 16, padding: 14, borderWidth: 1, maxWidth: "88%" as const },
    userBubble: { alignSelf: "flex-end" as const },
    assistantBubble: { alignSelf: "flex-start" as const },
    bubbleText: { fontSize: 14, lineHeight: 20 },
    suggestions: { borderTopWidth: 1, borderTopColor: c.border },
    suggestionChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
    inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 10, padding: 12, borderTopWidth: 1 },
    input: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14, maxHeight: 100 },
    sendBtn: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  });
}
