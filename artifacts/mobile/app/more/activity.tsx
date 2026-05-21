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
        <Text style={[styles.logActor, { color: c.text }]}>{log.actor}</Text>
        <Text style={[styles.logDesc, { color: c.textSecondary }]} numberOfLines={2}>{log.description}</Text>
        <View style={styles.logMeta}>
          <View style={[styles.entityBadge, { backgroundColor: color + "15" }]}>
            <Text style={[styles.entityText, { color }]}>{log.entityType}</Text>
          </View>
          <Text style={[styles.logTime, { color: c.textMuted }]}>{timeAgo(log.timestamp)}</Text>
        </View>
      </View>
    </View>
  );
}

export default function ActivityScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { activityLogs } = useData();
  const [filter, setFilter] = useState<ActionFilter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return activityLogs;
    return activityLogs.filter((l) => l.action === filter);
  }, [activityLogs, filter]);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {ACTION_TYPES.map((a) => (
          <Pressable key={a} onPress={() => setFilter(a)}
            style={[styles.chip, { backgroundColor: c.card, borderColor: c.border }, filter === a && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
            <Text style={[styles.chipText, { color: c.textSecondary }, filter === a && { color: c.primary, fontWeight: "600" }]}>
              {a === "all" ? "All" : a.charAt(0).toUpperCase() + a.slice(1)}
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
        ListEmptyComponent={<View style={styles.empty}><Feather name="list" size={40} color={c.textMuted} /><Text style={[styles.emptyText, { color: c.textMuted }]}>No activity logs</Text></View>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filterRow: { marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  logItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  logIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 2 },
  logActor: { fontSize: 13, fontWeight: "700" as const },
  logDesc: { fontSize: 13, marginTop: 2 },
  logMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  entityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  entityText: { fontSize: 11, fontWeight: "600" as const },
  logTime: { fontSize: 11 },
  separator: { height: 1 },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
});
