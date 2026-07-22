import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import { useToast } from "@/components/Toast";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, Platform, Pressable,
  ScrollView, StyleSheet, Text, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { createBackup, listBackups, restoreBackup } = useData();
  const { canManageFinancials } = useAuth();
  const { showToast, ToastEl } = useToast();
  const [backups, setBackups] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => { loadBackups(); }, []);

  const loadBackups = async () => {
    setLoading(true);
    const list = await listBackups();
    setBackups(list);
    setLoading(false);
  };

  const handleCreateBackup = () => {
    if (!canManageFinancials()) {
      showToast("Only admins can create backups", "error"); return;
    }
    Alert.alert("Create Backup", "Save a snapshot of all current data?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Create", onPress: async () => {
          setCreating(true);
          try {
            await createBackup();
            await loadBackups();
            showToast("Backup created successfully");
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } finally { setCreating(false); }
        },
      },
    ]);
  };

  const handleRestore = (dateKey: string) => {
    if (!canManageFinancials()) {
      showToast("Only admins and super admins can restore backups", "error"); return;
    }
    Alert.alert(
      "Restore Data",
      `⚠️ This will replace ALL current data with the snapshot from ${dateKey}.\n\nThis action requires Admin or Super Admin approval and cannot be undone. Confirm to proceed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore", style: "destructive",
          onPress: async () => {
            setRestoring(dateKey);
            try {
              const ok = await restoreBackup(dateKey);
              if (ok) {
                showToast("Data restored from " + dateKey);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await loadBackups();
              } else {
                showToast("Restore failed — backup not found", "error");
              }
            } finally { setRestoring(null); }
          },
        },
      ]
    );
  };

  const formatDate = (dateKey: string) => {
    try {
      const d = new Date(dateKey + "T00:00:00");
      return d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    } catch { return dateKey; }
  };

  const isToday = (dateKey: string) => dateKey === new Date().toISOString().slice(0, 10);

  if (!canManageFinancials()) {
    return (
      <View style={[styles.root, { backgroundColor: c.background, alignItems: "center", justifyContent: "center" }]}>
        <Feather name="lock" size={44} color={c.textMuted} />
        <Text style={[styles.emptyTitle, { color: c.text, marginTop: 16 }]}>Admin Access Required</Text>
        <Text style={[styles.emptyHint, { color: c.textMuted }]}>Only admins and super admins can manage backups</Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {ToastEl}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Info banner */}
        <View style={[styles.infoBanner, { backgroundColor: c.primaryLight, borderColor: c.primary + "44" }]}>
          <View style={[styles.infoIconBox, { backgroundColor: c.primary + "22" }]}>
            <Feather name="shield" size={22} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.infoTitle, { color: c.primary }]}>Daily Auto-Backup Active</Text>
            <Text style={[styles.infoText, { color: c.primary + "BB" }]}>
              A snapshot is saved automatically each day you open the app. Up to 30 daily restore points are kept.
            </Text>
          </View>
        </View>

        {/* Role notice */}
        <View style={[styles.roleRow, { backgroundColor: c.cardElevated, borderColor: c.border }]}>
          <Feather name="user-check" size={15} color={c.textSecondary} />
          <Text style={[styles.roleText, { color: c.textSecondary }]}>
            Restoring data requires Admin or Super Admin approval.
          </Text>
        </View>

        {/* Create backup button */}
        <Pressable
          onPress={handleCreateBackup}
          disabled={creating}
          style={({ pressed }) => [styles.createBtn, { backgroundColor: c.primary, opacity: pressed || creating ? 0.75 : 1 }]}
        >
          {creating ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Feather name="upload-cloud" size={18} color="#fff" />
          )}
          <Text style={styles.createBtnText}>{creating ? "Creating backup…" : "Create Backup Now"}</Text>
        </Pressable>

        <Text style={[styles.sectionTitle, { color: c.text }]}>
          Restore Points{backups.length > 0 ? ` (${backups.length})` : ""}
        </Text>

        {loading ? (
          <ActivityIndicator color={c.primary} size="large" style={{ marginTop: 40 }} />
        ) : backups.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="database" size={44} color={c.textMuted} />
            <Text style={[styles.emptyTitle, { color: c.text }]}>No backups yet</Text>
            <Text style={[styles.emptyHint, { color: c.textMuted }]}>
              A backup will be created automatically next time you open the app, or tap "Create Backup Now" above.
            </Text>
          </View>
        ) : (
          backups.map((dateKey, i) => (
            <View key={dateKey} style={[styles.backupCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <View style={[styles.backupIcon, { backgroundColor: isToday(dateKey) ? c.primaryLight : c.cardElevated }]}>
                <Feather name="database" size={18} color={isToday(dateKey) ? c.primary : c.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <Text style={[styles.backupDate, { color: c.text }]}>{formatDate(dateKey)}</Text>
                  {isToday(dateKey) && (
                    <View style={[styles.badge, { backgroundColor: c.incomeLight }]}>
                      <Text style={[styles.badgeText, { color: c.income }]}>Today</Text>
                    </View>
                  )}
                  {i === 0 && !isToday(dateKey) && (
                    <View style={[styles.badge, { backgroundColor: c.primaryLight }]}>
                      <Text style={[styles.badgeText, { color: c.primary }]}>Latest</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.backupKey, { color: c.textMuted }]}>{dateKey}</Text>
              </View>
              <Pressable
                onPress={() => handleRestore(dateKey)}
                disabled={!!restoring}
                style={({ pressed }) => [styles.restoreBtn, { borderColor: c.border, opacity: pressed || !!restoring ? 0.6 : 1 }]}
              >
                {restoring === dateKey ? (
                  <ActivityIndicator color={c.primary} size="small" />
                ) : (
                  <>
                    <Feather name="rotate-ccw" size={13} color={c.primary} />
                    <Text style={[styles.restoreBtnText, { color: c.primary }]}>Restore</Text>
                  </>
                )}
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    infoBanner: { flexDirection: "row", gap: 12, borderRadius: 14, padding: 14, borderWidth: 1, alignItems: "flex-start", marginTop: 16, marginBottom: 12 },
    infoIconBox: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    infoTitle: { fontSize: 13, fontWeight: "700" as const, marginBottom: 4 },
    infoText: { fontSize: 12, lineHeight: 17 },
    roleRow: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, padding: 10, borderWidth: 1, marginBottom: 16 },
    roleText: { fontSize: 12, flex: 1 },
    createBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, height: 52, borderRadius: 14, marginBottom: 24 },
    createBtnText: { fontSize: 15, fontWeight: "700" as const, color: "#fff" },
    sectionTitle: { fontSize: 16, fontWeight: "700" as const, marginBottom: 12 },
    backupCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 10 },
    backupIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    backupDate: { fontSize: 12, fontWeight: "600" as const },
    backupKey: { fontSize: 11, marginTop: 2 },
    badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 20 },
    badgeText: { fontSize: 10, fontWeight: "700" as const },
    restoreBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1, flexShrink: 0 },
    restoreBtnText: { fontSize: 12, fontWeight: "600" as const },
    empty: { alignItems: "center", paddingVertical: 60, gap: 12, paddingHorizontal: 16 },
    emptyTitle: { fontSize: 16, fontWeight: "600" as const },
    emptyHint: { fontSize: 13, textAlign: "center" as const, lineHeight: 19 },
  });
}
