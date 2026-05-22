import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type ActivityLog } from "@/contexts/DataContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ACTION_TYPES = ["all", "created", "edited", "deleted", "paid", "transferred"] as const;
type ActionFilter = (typeof ACTION_TYPES)[number];

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function LogItem({ log }: { log: ActivityLog }) {
  const { c } = useTheme();
  const color =
    log.action === "created" ? c.income :
    log.action === "deleted" ? c.expense :
    log.action === "paid" ? c.primary :
    log.action === "transferred" ? c.transfer :
    log.action === "edited" ? c.accent : c.textSecondary;

  const icon: "plus-circle" | "trash-2" | "credit-card" | "repeat" | "edit-2" | "activity" =
    log.action === "created" ? "plus-circle" :
    log.action === "deleted" ? "trash-2" :
    log.action === "paid" ? "credit-card" :
    log.action === "transferred" ? "repeat" :
    log.action === "edited" ? "edit-2" : "activity";

  return (
    <View style={styles.logItem}>
      <View style={[styles.logIcon, { backgroundColor: color + "22" }]}>
        <Feather name={icon} size={15} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={[styles.logActor, { color: c.text }]}>{log.actor}</Text>
          <Text style={[styles.logTime, { color: c.textMuted }]}>{timeAgo(log.timestamp)}</Text>
        </View>
        <Text style={[styles.logDesc, { color: c.textSecondary }]} numberOfLines={2}>{log.description}</Text>
        <View style={styles.logMeta}>
          <View style={[styles.entityBadge, { backgroundColor: color + "15" }]}>
            <Text style={[styles.entityText, { color }]}>{log.entityType}</Text>
          </View>
          <View style={[styles.actionBadge, { backgroundColor: c.cardElevated }]}>
            <Text style={[styles.actionBadgeText, { color: c.textMuted }]}>{log.action}</Text>
          </View>
          {log.branch && (
            <View style={[styles.actionBadge, { backgroundColor: c.cardElevated }]}>
              <Text style={[styles.actionBadgeText, { color: c.textMuted }]}>{log.branch}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

export default function ActivityScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { activityLogs } = useData();
  const [actionFilter, setActionFilter] = useState<ActionFilter>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");

  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);

  const filtered = useMemo(() => {
    let list = activityLogs.filter((l) => inDateRange(l.timestamp, dateRange));
    if (actionFilter !== "all") list = list.filter((l) => l.action === actionFilter);
    return list;
  }, [activityLogs, actionFilter, dateRange]);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} style={{ marginTop: 8 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {ACTION_TYPES.map((a) => (
          <Pressable key={a} onPress={() => setActionFilter(a)}
            style={[styles.chip, { backgroundColor: c.card, borderColor: c.border }, actionFilter === a && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
            <Text style={[styles.chipText, { color: c.textSecondary }, actionFilter === a && { color: c.primary, fontWeight: "600" }]}>
              {a === "all" ? "All Actions" : a.charAt(0).toUpperCase() + a.slice(1)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={filtered}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <LogItem log={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 + (Platform.OS === "web" ? 34 : insets.bottom) }}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: c.border + "44" }]} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="list" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No activity{datePreset !== "all" ? " in this period" : ""}</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filterRow: { marginBottom: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  logItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  logIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 2 },
  logActor: { fontSize: 13, fontWeight: "700" as const },
  logDesc: { fontSize: 13, marginTop: 2 },
  logMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, flexWrap: "wrap" as const },
  entityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  entityText: { fontSize: 11, fontWeight: "600" as const },
  actionBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  actionBadgeText: { fontSize: 10 },
  logTime: { fontSize: 11 },
  separator: { height: 1 },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
});
