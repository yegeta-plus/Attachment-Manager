import { useAuth } from "@/contexts/AuthContext";
import colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const c = colors.dark;

const MODULES: Array<{ icon: string; label: string; route: string; color: string; desc: string }> = [
  { icon: "trending-down", label: "Loans", route: "/more/loans", color: c.loan, desc: "Track borrowed money" },
  { icon: "repeat", label: "Recurring", route: "/more/recurring", color: c.income, desc: "Scheduled payments" },
  { icon: "target", label: "Goals", route: "/more/goals", color: c.accent, desc: "Business targets" },
  { icon: "package", label: "Assets", route: "/more/assets", color: c.transfer, desc: "Business inventory" },
  { icon: "bar-chart-2", label: "Reports", route: "/more/reports", color: c.equb, desc: "Financial analysis" },
  { icon: "list", label: "Activity Log", route: "/more/activity", color: c.textSecondary, desc: "Full audit trail" },
];

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, canManageUsers } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const roleColor = user?.role === "super_admin" ? c.accent : user?.role === "admin" ? c.primary : c.textSecondary;
  const roleLabel = user?.role === "super_admin" ? "Super Admin" : user?.role === "admin" ? "Admin" : "Employee";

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
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0) ?? "U"}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{user?.name}</Text>
            <View style={[styles.roleBadge, { backgroundColor: roleColor + "22" }]}>
              <Text style={[styles.roleText, { color: roleColor }]}>{roleLabel}</Text>
            </View>
            <Text style={styles.profileBranch}>{user?.branch}</Text>
          </View>
          <Pressable
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); logout(); }}
            style={styles.logoutBtn}
          >
            <Feather name="log-out" size={18} color={c.expense} />
          </Pressable>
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
              <Text style={styles.infoText}>PlusZone v1.0</Text>
            </View>
            <View style={styles.infoRow}>
              <Feather name="globe" size={16} color={c.textMuted} />
              <Text style={styles.infoText}>Ethiopian Business ERP</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { paddingHorizontal: 20, paddingBottom: 12 },
  pageTitle: { fontSize: 24, fontWeight: "800" as const, color: c.text },
  profileCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: c.card, marginHorizontal: 16, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: c.border, marginBottom: 8,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.primaryLight, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 20, fontWeight: "700" as const, color: c.primary },
  profileName: { fontSize: 16, fontWeight: "700" as const, color: c.text },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20, alignSelf: "flex-start", marginTop: 4 },
  roleText: { fontSize: 11, fontWeight: "600" as const },
  profileBranch: { fontSize: 12, color: c.textMuted, marginTop: 2 },
  logoutBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: c.expenseLight, alignItems: "center", justifyContent: "center" },
  section: { paddingHorizontal: 16, marginTop: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "700" as const, color: c.text, marginBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap" as const, gap: 12 },
  moduleCard: {
    width: "47%" as const, backgroundColor: c.card, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: c.border,
  },
  moduleIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  moduleLabel: { fontSize: 14, fontWeight: "700" as const, color: c.text },
  moduleDesc: { fontSize: 12, color: c.textMuted, marginTop: 2 },
  infoCard: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border, gap: 12 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoText: { fontSize: 13, color: c.textSecondary },
});
