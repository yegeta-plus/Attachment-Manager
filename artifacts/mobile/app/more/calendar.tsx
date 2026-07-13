import { useData, type CalendarEvent } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { formatEthiopian, formatEthiopianShort } from "@/utils/ethiopianCalendar";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function daysFromNow(iso: string): number {
  const due = new Date(iso);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - now.getTime()) / 86400000);
}

type AgendaItem = {
  id: string;
  title: string;
  date: string;
  type: "custom" | "recurring" | "loan" | "equb" | "equb_end" | "receivable";
  color: string;
  subtitle?: string;
  daysLeft: number;
  sourceId?: string;
};

function UrgencyBadge({ days }: { days: number }) {
  const color = days < 0 ? "#EF4444" : days === 0 ? "#F59E0B" : days <= 3 ? "#F97316" : days <= 7 ? "#3B82F6" : "#6B7280";
  const label = days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days}d`;
  return (
    <View style={{ backgroundColor: color + "22", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 }}>
      <Text style={{ color, fontSize: 11, fontWeight: "700" as const }}>{label}</Text>
    </View>
  );
}

function AddEventModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { addCalendarEvent } = useData();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [recurrence, setRecurrence] = useState<CalendarEvent["recurrence"]>("none");
  const [reminderDays, setReminderDays] = useState("3");

  const reset = () => { setTitle(""); setDate(""); setNote(""); setRecurrence("none"); setReminderDays("3"); };

  const handleAdd = () => {
    if (!title.trim()) { Alert.alert("Error", "Title is required."); return; }
    if (!date.trim()) { Alert.alert("Error", "Date is required (YYYY-MM-DD)."); return; }
    const d = new Date(date);
    if (isNaN(d.getTime())) { Alert.alert("Error", "Invalid date format. Use YYYY-MM-DD."); return; }
    addCalendarEvent({ title: title.trim(), date: d.toISOString(), note: note.trim() || undefined, recurrence, reminderDays: parseInt(reminderDays) || 3 });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    reset(); onClose();
  };

  const inputStyle = [{ borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 12, backgroundColor: c.cardElevated, borderColor: c.border, color: c.text }];
  const RECURRENCES: Array<{ label: string; value: CalendarEvent["recurrence"] }> = [
    { label: "None", value: "none" }, { label: "Daily", value: "daily" },
    { label: "Weekly", value: "weekly" }, { label: "Monthly", value: "monthly" },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, maxHeight: "85%" as const }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: "#555", alignSelf: "center" as const, marginBottom: 16 }} />
          <Text style={{ fontSize: 20, fontWeight: "800" as const, color: c.text, marginBottom: 20 }}>New Calendar Event</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={{ fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 6 }}>Title *</Text>
            <TextInput style={inputStyle} value={title} onChangeText={setTitle} placeholder="e.g. Electric Bill Due" placeholderTextColor={c.textMuted} />
            <Text style={{ fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 6 }}>Date * (YYYY-MM-DD)</Text>
            <TextInput style={inputStyle} value={date} onChangeText={setDate} placeholder="2025-12-31" placeholderTextColor={c.textMuted} />
            <Text style={{ fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 6 }}>Recurrence</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {RECURRENCES.map((r) => (
                <Pressable key={r.value} onPress={() => setRecurrence(r.value)} style={[{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 }, { borderColor: recurrence === r.value ? c.primary : c.border, backgroundColor: recurrence === r.value ? c.primaryLight : c.cardElevated }]}>
                  <Text style={{ color: recurrence === r.value ? c.primary : c.textSecondary, fontSize: 13, fontWeight: "600" as const }}>{r.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={{ fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 6 }}>Remind (days before)</Text>
            <TextInput style={inputStyle} value={reminderDays} onChangeText={setReminderDays} placeholder="3" placeholderTextColor={c.textMuted} keyboardType="number-pad" />
            <Text style={{ fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 6 }}>Note (optional)</Text>
            <TextInput style={inputStyle} value={note} onChangeText={setNote} placeholder="Additional details..." placeholderTextColor={c.textMuted} multiline numberOfLines={2} />
            <Pressable onPress={handleAdd} style={{ backgroundColor: c.primary, borderRadius: 14, padding: 16, alignItems: "center" as const, marginTop: 8 }}>
              <Text style={{ fontSize: 16, fontWeight: "700" as const, color: c.background }}>Add Event</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { recurringPayments, loans, equbs, receivables, calendarEvents, deleteCalendarEvent, getEqubEndDate } = useData();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [showAdd, setShowAdd] = useState(false);
  const [tab, setTab] = useState<"upcoming" | "all">("upcoming");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const agenda: AgendaItem[] = useMemo(() => {
    const items: AgendaItem[] = [];

    recurringPayments.filter((r) => r.active).forEach((r) => {
      items.push({ id: `rec-${r.id}`, title: r.name, date: r.nextDue, type: "recurring", color: c.income, subtitle: `ETB ${r.amount.toLocaleString()} · ${r.interval}`, daysLeft: daysFromNow(r.nextDue), sourceId: r.id });
    });

    loans.filter((l) => l.active).forEach((l) => {
      items.push({ id: `loan-${l.id}`, title: `Loan — ${l.lender}`, date: l.dueDate, type: "loan", color: c.loan, subtitle: `ETB ${l.remaining.toLocaleString()} remaining`, daysLeft: daysFromNow(l.dueDate), sourceId: l.id });
    });

    equbs.filter((e) => e.active && e.currentRound <= e.members).forEach((e) => {
      const intervalDays = e.interval === "weekly" ? 7 : e.interval === "every_10_days" ? 10 : e.interval === "every_15_days" ? 15 : 30;
      const lastPay = e.payments.length ? new Date(e.payments[e.payments.length - 1].date) : new Date(e.startDate);
      const nextDue = new Date(lastPay.getTime() + intervalDays * 86400000).toISOString();
      items.push({ id: `equb-${e.id}`, title: `${e.name} — Round ${e.currentRound}`, date: nextDue, type: "equb", color: c.equb, subtitle: `ETB ${e.contribution.toLocaleString()} contribution`, daysLeft: daysFromNow(nextDue), sourceId: e.id });
      const endDate = getEqubEndDate(e);
      items.push({ id: `equb-end-${e.id}`, title: `${e.name} — Ends`, date: endDate, type: "equb_end", color: c.equb + "99", subtitle: `Final round of ${e.members}-member equb`, daysLeft: daysFromNow(endDate), sourceId: e.id });
    });

    receivables.filter((r) => (r.status === "outstanding" || r.status === "partial") && r.dueDate).forEach((r) => {
      items.push({ id: `rec-${r.id}`, title: `Receivable — ${r.customerName}`, date: r.dueDate!, type: "receivable", color: "#F59E0B", subtitle: `ETB ${r.outstanding.toLocaleString()} outstanding`, daysLeft: daysFromNow(r.dueDate!), sourceId: r.id });
    });

    calendarEvents.forEach((e) => {
      items.push({ id: `evt-${e.id}`, title: e.title, date: e.date, type: "custom", color: e.color || c.primary, subtitle: e.note, daysLeft: daysFromNow(e.date), sourceId: e.id });
    });

    return items.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [recurringPayments, loans, equbs, receivables, calendarEvents, c, getEqubEndDate]);

  const TYPE_FILTERS = [
    { value: "all", label: "All" },
    { value: "custom", label: "Custom" },
    { value: "recurring", label: "Recurring" },
    { value: "loan", label: "Loan" },
    { value: "equb", label: "Equb" },
    { value: "receivable", label: "Receivable" },
  ];

  const baseDisplayed = tab === "upcoming" ? agenda.filter((i) => i.daysLeft >= -7 && i.daysLeft <= 90) : agenda;
  const displayed = typeFilter === "all" ? baseDisplayed : baseDisplayed.filter((i) =>
    typeFilter === "equb" ? (i.type === "equb" || i.type === "equb_end") : i.type === typeFilter
  );

  const TYPE_ICON: Record<string, string> = { custom: "calendar", recurring: "repeat", loan: "trending-down", equb: "users", equb_end: "flag", receivable: "inbox" };
  const TYPE_LABEL: Record<string, string> = { custom: "Event", recurring: "Recurring", loan: "Loan", equb: "Equb Round", equb_end: "Equb End", receivable: "Receivable" };

  const handleDelete = (item: AgendaItem) => {
    if (item.type !== "custom") {
      Alert.alert("Info", "Derived items come from their source module. To change this date, edit the source record.");
      return;
    }
    Alert.alert("Delete Event", `Remove "${item.title}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { deleteCalendarEvent(item.sourceId!); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } },
    ]);
  };

  const renderItem = ({ item }: { item: AgendaItem }) => (
    <View style={[styles.eventCard, { borderColor: item.color + "44", borderLeftColor: item.color, borderLeftWidth: 4 }]}>
      <View style={[styles.eventIcon, { backgroundColor: item.color + "22" }]}>
        <Feather name={TYPE_ICON[item.type] as "calendar"} size={18} color={item.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.eventTitle, { color: c.text }]}>{item.title}</Text>
        <Text style={{ color: c.textMuted, fontSize: 11, marginTop: 2 }}>{TYPE_LABEL[item.type]} · {formatEthiopianShort(item.date)}</Text>
        {item.subtitle ? <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: 2 }}>{item.subtitle}</Text> : null}
      </View>
      <View style={{ alignItems: "flex-end" as const, gap: 6 }}>
        <UrgencyBadge days={item.daysLeft} />
        {item.type === "custom" && (
          <Pressable onPress={() => handleDelete(item)}>
            <Feather name="trash-2" size={14} color={c.textMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );

  const overdue = displayed.filter((i) => i.daysLeft < 0);
  const thisWeek = displayed.filter((i) => i.daysLeft >= 0 && i.daysLeft <= 7);
  const upcoming = displayed.filter((i) => i.daysLeft > 7);

  const sections = [
    { key: "overdue", label: "Overdue", color: "#EF4444", items: overdue },
    { key: "week", label: "This Week", color: "#F97316", items: thisWeek },
    { key: "upcoming", label: "Upcoming", color: c.textSecondary, items: upcoming },
  ].filter((s) => s.items.length > 0);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={c.text} />
        </Pressable>
        <Text style={[styles.title, { color: c.text }]}>Calendar</Text>
        <Pressable onPress={() => { Haptics.selectionAsync(); setShowAdd(true); }} style={[styles.addIcon, { backgroundColor: c.primaryLight }]}>
          <Feather name="plus" size={20} color={c.primary} />
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        {(["upcoming", "all"] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && { borderBottomColor: c.primary, borderBottomWidth: 2 }]}>
            <Text style={[styles.tabText, { color: tab === t ? c.primary : c.textSecondary }]}>{t === "upcoming" ? "Upcoming (90d)" : "All Events"}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 48, flexShrink: 0 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
        {TYPE_FILTERS.map((f) => (
          <Pressable key={f.value} onPress={() => setTypeFilter(f.value)}
            style={[{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, height: 32, justifyContent: "center" as const },
              typeFilter === f.value
                ? { backgroundColor: c.primaryLight, borderColor: c.primary }
                : { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[{ fontSize: 13 }, typeFilter === f.value ? { color: c.primary, fontWeight: "600" as const } : { color: c.textSecondary }]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 + insets.bottom }}>
        {sections.length === 0 && (
          <View style={{ alignItems: "center" as const, paddingTop: 60 }}>
            <Feather name="calendar" size={48} color={c.textMuted} />
            <Text style={{ color: c.textMuted, fontSize: 16, marginTop: 16 }}>No events in this range</Text>
            <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 4 }}>Add freeform events or create recurring bills, loans, equbs</Text>
          </View>
        )}
        {sections.map((sec) => (
          <View key={sec.key} style={{ marginBottom: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sec.color }} />
              <Text style={{ color: sec.color, fontSize: 13, fontWeight: "700" as const }}>{sec.label.toUpperCase()}</Text>
              <Text style={{ color: c.textMuted, fontSize: 12 }}>({sec.items.length})</Text>
            </View>
            {sec.items.map((item) => <View key={item.id}>{renderItem({ item })}</View>)}
          </View>
        ))}
      </ScrollView>

      <AddEventModal visible={showAdd} onClose={() => setShowAdd(false)} />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
    backBtn: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
    title: { flex: 1, fontSize: 22, fontWeight: "800" as const },
    addIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    tabRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: c.border, marginHorizontal: 16 },
    tab: { flex: 1, paddingVertical: 10, alignItems: "center" },
    tabText: { fontSize: 14, fontWeight: "600" as const },
    eventCard: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: c.card, borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 8 },
    eventIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    eventTitle: { fontSize: 14, fontWeight: "700" as const },
  });
}
