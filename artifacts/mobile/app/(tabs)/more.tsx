import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeColors, type ThemeMode } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useMemo } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const { c, mode, isDark, setMode } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { user, logout, canEditUsers, canManageCategories, canManageFinancials, isSuperAdmin } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const roleColor = user?.role === "super_admin" ? c.accent : user?.role === "admin" ? c.primary : c.textSecondary;
  const roleLbl = user?.role === "super_admin" ? "Super Admin" : user?.role === "admin" ? "Admin" : "Employee";

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out", style: "destructive",
        onPress: async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  const MODULES = useMemo(() => {
    const base: Array<{ icon: string; label: string; route: string; color: string; desc: string }> = [
      { icon: "trending-down", label: "Loans", route: "/more/loans", color: c.loan, desc: "Track borrowed money" },
      { icon: "inbox", label: "Receivables", route: "/more/receivables", color: "#F59E0B", desc: "Customer payments owed" },
      { icon: "calendar", label: "Calendar", route: "/more/calendar", color: c.primary, desc: "Upcoming events & bills" },
      { icon: "repeat", label: "Recurring", route: "/more/recurring", color: c.income, desc: "Scheduled payments" },
      { icon: "target", label: "Goals", route: "/more/goals", color: c.accent, desc: "Business targets" },
      { icon: "package", label: "Assets", route: "/more/assets", color: c.transfer, desc: "Business inventory" },
      { icon: "bar-chart-2", label: "Reports", route: "/more/reports", color: c.equb, desc: "Financial analysis" },
      { icon: "list", label: "Activity Log", route: "/more/activity", color: c.textSecondary, desc: "Full audit trail" },
      { icon: "cpu", label: "AI Assistant", route: "/more/ai-assistant", color: "#8B5CF6", desc: "Financial Q&A" },
    ];
    if (canManageCategories()) {
      base.push({ icon: "tag", label: "Categories", route: "/more/categories", color: c.primary, desc: "Manage categories" });
    }
    if (canManageFinancials()) {
      base.push({ icon: "database", label: "Backup & Restore", route: "/more/backup", color: "#8B5CF6", desc: "Daily snapshots & restore" });
    }
    if (canEditUsers()) {
      base.push({ icon: "users", label: "Users", route: "/more/users", color: c.accent, desc: "User management" });
    }
    return base;
  }, [c, canEditUsers, canManageCategories]);

  const THEME_OPTIONS: { label: string; value: ThemeMode; icon: string }[] = [
    { label: "Auto", value: "system", icon: "monitor" },
    { label: "Light", value: "light", icon: "sun" },
    { label: "Dark", value: "dark", icon: "moon" },
  ];

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 + (Platform.OS === "web" ? 34 : insets.bottom) }}
      >
        <View style={[styles.topBar, { paddingTop: topPad + 12 }]}>
          <Text style={styles.pageTitle}>More</Text>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={[styles.avatar, { backgroundColor: roleColor + "22" }]}>
            <Text style={[styles.avatarText, { color: roleColor }]}>{user?.name?.charAt(0) ?? "U"}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{user?.name}</Text>
            <View style={[styles.roleBadge, { backgroundColor: roleColor + "22" }]}>
              <Text style={[styles.roleText, { color: roleColor }]}>{roleLbl}</Text>
            </View>
            <Text style={styles.profileBranch}>{user?.email} · {user?.branch}</Text>
          </View>
          <Pressable onPress={handleLogout} style={[styles.logoutBtn, { backgroundColor: c.expenseLight }]}>
            <Feather name="log-out" size={18} color={c.expense} />
          </Pressable>
        </View>

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={[styles.settingsCard, { borderColor: c.border }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <View style={[styles.settingIcon, { backgroundColor: c.primaryLight }]}>
                <Feather name={isDark ? "moon" : "sun"} size={18} color={c.primary} />
              </View>
              <Text style={styles.settingLabel}>Theme</Text>
            </View>
            <View style={styles.themeRow}>
              {THEME_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.value}
                  onPress={() => { setMode(opt.value); Haptics.selectionAsync(); }}
                  style={[
                    styles.themeChip,
                    mode === opt.value && { backgroundColor: c.primaryLight, borderColor: c.primary },
                  ]}
                >
                  <Feather name={opt.icon as "sun"} size={14} color={mode === opt.value ? c.primary : c.textSecondary} />
                  <Text style={[styles.themeChipText, mode === opt.value && { color: c.primary }]}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* Module Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Modules</Text>
          <View style={styles.grid}>
            {MODULES.map((m) => (
              <Pressable
                key={m.route}
                style={({ pressed }) => [styles.moduleCard, pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] }]}
                onPress={() => { Haptics.selectionAsync(); router.push(m.route as never); }}
              >
                <View style={[styles.moduleIcon, { backgroundColor: m.color + "22" }]}>
                  <Feather name={m.icon as "list"} size={22} color={m.color} />
                </View>
                <Text style={styles.moduleLabel}>{m.label}</Text>
                <Text style={styles.moduleDesc}>{m.desc}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* App Info */}
        <View style={styles.section}>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Feather name="info" size={16} color={c.textMuted} />
              <Text style={styles.infoText}>PlusZone v1.0 · Ethiopian Business ERP</Text>
            </View>
            <View style={styles.infoRow}>
              <Feather name="shield" size={16} color={c.textMuted} />
              <Text style={styles.infoText}>Role: {roleLbl} · {user?.branch}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    topBar: { paddingHorizontal: 20, paddingBottom: 12 },
    pageTitle: { fontSize: 24, fontWeight: "800" as const, color: c.text },
    profileCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.card, marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border, marginBottom: 8 },
    avatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
    avatarText: { fontSize: 20, fontWeight: "700" as const },
    profileName: { fontSize: 16, fontWeight: "700" as const, color: c.text },
    roleBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20, alignSelf: "flex-start" as const, marginTop: 4 },
    roleText: { fontSize: 11, fontWeight: "600" as const },
    profileBranch: { fontSize: 11, color: c.textMuted, marginTop: 3 },
    logoutBtn: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    section: { paddingHorizontal: 16, marginTop: 20 },
    sectionTitle: { fontSize: 16, fontWeight: "700" as const, color: c.text, marginBottom: 12 },
    settingsCard: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1 },
    settingIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    settingLabel: { fontSize: 15, fontWeight: "600" as const, color: c.text },
    themeRow: { flexDirection: "row", gap: 8 },
    themeChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 10, backgroundColor: c.cardElevated, borderRadius: 12, borderWidth: 1, borderColor: c.border },
    themeChipText: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary },
    grid: { flexDirection: "row", flexWrap: "wrap" as const, gap: 12 },
    moduleCard: { width: "47%" as const, backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border },
    moduleIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 10 },
    moduleLabel: { fontSize: 14, fontWeight: "700" as const, color: c.text },
    moduleDesc: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    infoCard: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border, gap: 12 },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    infoText: { fontSize: 13, color: c.textSecondary },
  });
}
