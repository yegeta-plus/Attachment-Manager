import { useData, type ActivityLog } from "@/contexts/DataContext";
import colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const c = colors.dark;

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

function actionColor(action: string) {
  if (action === "created") return c.income;
  if (action === "deleted") return c.expense;
  if (action === "paid") return c.primary;
  if (action === "transferred") return c.transfer;
  if (action === "edited") return c.accent;
  return c.textSecondary;
}

function actionIcon(action: string): "plus-circle" | "trash-2" | "credit-card" | "repeat" | "edit-2" | "activity" {
  if (action === "created") return "plus-circle";
  if (action === "deleted") return "trash-2";
  if (action === "paid") return "credit-card";
  if (action === "transferred") return "repeat";
  if (action === "edited") return "edit-2";
  return "activity";
}

function LogItem({ log }: { log: ActivityLog }) {
  const color = actionColor(log.action);
  return (
    <View style={styles.logItem}>
      <View style={[styles.logIcon, { backgroundColor: color + "22" }]}>
        <Feather name={actionIcon(log.action)} size={15} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.logActor}>{log.actor}</Text>
        <Text style={styles.logDesc} numberOfLines={2}>{log.description}</Text>
        <View style={styles.logMeta}>
          <View style={[styles.entityBadge, { backgroundColor: color + "15" }]}>
            <Text style={[styles.entityText, { color }]}>{log.entityType}</Text>
          </View>
          <Text style={styles.logTime}>{timeAgo(log.timestamp)}</Text>
        </View>
      </View>
    </View>
  );
}

export default function ActivityScreen() {
  const insets = useSafeAreaInsets();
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
            style={[styles.chip, filter === a && styles.chipActive]}>
            <Text style={[styles.chipText, filter === a && styles.chipTextActive]}>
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
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="list" size={40} color={c.textMuted} />
            <Text style={styles.emptyText}>No activity logs</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filterRow: { marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.card, borderRadius: 20, borderWidth: 1, borderColor: c.border },
  chipActive: { backgroundColor: c.primaryLight, borderColor: c.primary },
  chipText: { fontSize: 13, color: c.textSecondary },
  chipTextActive: { color: c.primary, fontWeight: "600" as const },
  logItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 12 },
  logIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 2 },
  logActor: { fontSize: 13, fontWeight: "700" as const, color: c.text },
  logDesc: { fontSize: 13, color: c.textSecondary, marginTop: 2 },
  logMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  entityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  entityText: { fontSize: 11, fontWeight: "600" as const },
  logTime: { fontSize: 11, color: c.textMuted },
  separator: { height: 1, backgroundColor: c.border + "44" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: c.textMuted },
});
