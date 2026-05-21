import { useAuth, type User, type UserRole } from "@/contexts/AuthContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function roleColor(role: UserRole, c: ThemeColors) {
  if (role === "super_admin") return c.accent;
  if (role === "admin") return c.primary;
  return c.textSecondary;
}
function roleLabel(role: UserRole) {
  if (role === "super_admin") return "Super Admin";
  if (role === "admin") return "Admin";
  return "Employee";
}

const ROLES: { label: string; value: UserRole }[] = [
  { label: "Super Admin", value: "super_admin" },
  { label: "Admin", value: "admin" },
  { label: "Employee", value: "employee" },
];

const BRANCHES = ["Main Branch", "North Branch", "South Branch", "East Branch", "West Branch", "Online"];

function UserCard({
  u,
  currentUserId,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  u: User;
  currentUserId?: string;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const rc = roleColor(u.role, c);
  const isMe = u.id === currentUserId;

  return (
    <View style={styles.userCard}>
      <View style={[styles.avatar, { backgroundColor: rc + "33" }]}>
        <Text style={[styles.avatarText, { color: rc }]}>{u.name.charAt(0)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={styles.userName}>{u.name}</Text>
          {isMe && (
            <View style={[styles.meBadge, { backgroundColor: c.primaryLight }]}>
              <Text style={[styles.meBadgeText, { color: c.primary }]}>You</Text>
            </View>
          )}
        </View>
        <View style={[styles.roleBadge, { backgroundColor: rc + "22" }]}>
          <Text style={[styles.roleText, { color: rc }]}>{roleLabel(u.role)}</Text>
        </View>
        <Text style={styles.userEmail}>{u.email}</Text>
        <Text style={styles.userBranch}>{u.branch}</Text>
      </View>
      <View style={{ gap: 8 }}>
        {canEdit && (
          <Pressable onPress={onEdit} style={[styles.iconBtn, { backgroundColor: c.primaryLight }]}>
            <Feather name="edit-2" size={15} color={c.primary} />
          </Pressable>
        )}
        {canDelete && !isMe && (
          <Pressable onPress={onDelete} style={[styles.iconBtn, { backgroundColor: c.expenseLight }]}>
            <Feather name="trash-2" size={15} color={c.expense} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function AddUserModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { addUser } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("employee");
  const [branch, setBranch] = useState("Main Branch");

  const handleSave = () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert("Missing Fields", "Name, email and password are required.");
      return;
    }
    const ok = addUser({ name: name.trim(), email: email.trim().toLowerCase(), password, role, branch });
    if (!ok) { Alert.alert("Email Taken", "A user with this email already exists."); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setEmail(""); setPassword(""); setRole("employee"); onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Add New User</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Kebede Alemu" placeholderTextColor={c.textMuted} />
          <Text style={styles.label}>Email Address</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="user@example.com" placeholderTextColor={c.textMuted} keyboardType="email-address" autoCapitalize="none" />
          <Text style={styles.label}>Password</Text>
          <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Min 6 characters" placeholderTextColor={c.textMuted} secureTextEntry />
          <Text style={styles.label}>Role</Text>
          <View style={styles.chipRow}>
            {ROLES.map((r) => {
              const rc = roleColor(r.value, c);
              return (
                <Pressable key={r.value} onPress={() => setRole(r.value)}
                  style={[styles.chip, role === r.value && { backgroundColor: rc + "22", borderColor: rc }]}>
                  <Text style={[styles.chipText, role === r.value && { color: rc }]}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.label}>Branch</Text>
          <View style={styles.chipRow}>
            {BRANCHES.map((b) => (
              <Pressable key={b} onPress={() => setBranch(b)}
                style={[styles.chip, branch === b && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                <Text style={[styles.chipText, branch === b && { color: c.primary }]}>{b}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: c.primaryForeground }]}>Create User</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function EditUserModal({
  visible,
  targetUser,
  onClose,
}: {
  visible: boolean;
  targetUser: User | null;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { updateUser, resetPassword, canEditUserEmail, canChangeUserRole, canResetUserPassword } = useAuth();

  const [name, setName] = useState(targetUser?.name ?? "");
  const [email, setEmail] = useState(targetUser?.email ?? "");
  const [role, setRole] = useState<UserRole>(targetUser?.role ?? "employee");
  const [branch, setBranch] = useState(targetUser?.branch ?? "Main Branch");
  const [newPassword, setNewPassword] = useState("");
  const [showReset, setShowReset] = useState(false);

  React.useEffect(() => {
    if (targetUser) {
      setName(targetUser.name);
      setEmail(targetUser.email);
      setRole(targetUser.role);
      setBranch(targetUser.branch);
      setNewPassword("");
      setShowReset(false);
    }
  }, [targetUser]);

  if (!targetUser) return null;

  const handleSave = () => {
    if (!name.trim()) { Alert.alert("Name Required"); return; }
    const updates: Partial<User> = { name: name.trim(), branch };
    if (canEditUserEmail()) updates.email = email.trim().toLowerCase();
    if (canChangeUserRole()) updates.role = role;
    updateUser(targetUser.id, updates);
    if (canResetUserPassword() && newPassword.trim()) {
      resetPassword(targetUser.id, newPassword.trim());
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const LockedField = ({ label, value }: { label: string; value: string }) => (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.lockedInput]}>
        <Text style={styles.lockedText}>{value}</Text>
        <Feather name="lock" size={14} color={c.textMuted} />
      </View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Edit User</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={c.textMuted} />

          {canEditUserEmail() ? (
            <>
              <Text style={styles.label}>Email Address</Text>
              <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={c.textMuted} keyboardType="email-address" autoCapitalize="none" />
            </>
          ) : (
            <LockedField label="Email Address" value={targetUser.email} />
          )}

          {canChangeUserRole() ? (
            <>
              <Text style={styles.label}>Role</Text>
              <View style={styles.chipRow}>
                {ROLES.map((r) => {
                  const rc = roleColor(r.value, c);
                  return (
                    <Pressable key={r.value} onPress={() => setRole(r.value)}
                      style={[styles.chip, role === r.value && { backgroundColor: rc + "22", borderColor: rc }]}>
                      <Text style={[styles.chipText, role === r.value && { color: rc }]}>{r.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <LockedField label="Role" value={roleLabel(targetUser.role)} />
          )}

          <Text style={styles.label}>Branch</Text>
          <View style={styles.chipRow}>
            {BRANCHES.map((b) => (
              <Pressable key={b} onPress={() => setBranch(b)}
                style={[styles.chip, branch === b && { backgroundColor: c.primaryLight, borderColor: c.primary }]}>
                <Text style={[styles.chipText, branch === b && { color: c.primary }]}>{b}</Text>
              </Pressable>
            ))}
          </View>

          {canResetUserPassword() && (
            <>
              <Pressable onPress={() => setShowReset(!showReset)} style={styles.resetToggle}>
                <Feather name="key" size={15} color={c.accent} />
                <Text style={[styles.resetToggleText, { color: c.accent }]}>
                  {showReset ? "Cancel Password Reset" : "Reset Password"}
                </Text>
              </Pressable>
              {showReset && (
                <>
                  <Text style={styles.label}>New Password</Text>
                  <TextInput style={styles.input} value={newPassword} onChangeText={setNewPassword} placeholder="Enter new password" placeholderTextColor={c.textMuted} secureTextEntry />
                </>
              )}
            </>
          )}

          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={[styles.saveBtnText, { color: c.primaryForeground }]}>Save Changes</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function UsersScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { user, users, deleteUser, canAddUsers, canEditUsers, canDeleteUsers } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const roleCount = useMemo(() => ({
    super_admin: users.filter((u) => u.role === "super_admin").length,
    admin: users.filter((u) => u.role === "admin").length,
    employee: users.filter((u) => u.role === "employee").length,
  }), [users]);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <View style={styles.summaryRow}>
        {([
          { label: "Super Admin", role: "super_admin" as UserRole },
          { label: "Admin", role: "admin" as UserRole },
          { label: "Employee", role: "employee" as UserRole },
        ]).map((item) => {
          const rc = roleColor(item.role, c);
          return (
            <View key={item.role} style={[styles.summaryCard, { borderColor: rc + "44" }]}>
              <Text style={[styles.summaryCount, { color: rc }]}>{roleCount[item.role]}</Text>
              <Text style={styles.summaryLabel}>{item.label}</Text>
            </View>
          );
        })}
      </View>

      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => (
          <UserCard
            u={item}
            currentUserId={user?.id}
            canEdit={canEditUsers()}
            canDelete={canDeleteUsers()}
            onEdit={() => setEditing(item)}
            onDelete={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              Alert.alert("Delete User", `Remove "${item.name}"? This cannot be undone.`, [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => deleteUser(item.id) },
              ]);
            }}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 80 + bottomPad, gap: 10 }}
        showsVerticalScrollIndicator={false}
      />

      {canAddUsers() && (
        <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
          <LinearGradient colors={[c.primary, c.primary + "CC"]} style={styles.fabGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Feather name="user-plus" size={20} color={c.primaryForeground} />
          </LinearGradient>
        </Pressable>
      )}

      <AddUserModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <EditUserModal visible={!!editing} targetUser={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    summaryRow: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
    summaryCard: { flex: 1, backgroundColor: c.card, borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1 },
    summaryCount: { fontSize: 22, fontWeight: "800" as const },
    summaryLabel: { fontSize: 11, color: c.textMuted, marginTop: 2, textAlign: "center" as const },
    userCard: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border },
    avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
    avatarText: { fontSize: 18, fontWeight: "700" as const },
    meBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
    meBadgeText: { fontSize: 10, fontWeight: "600" as const },
    userName: { fontSize: 14, fontWeight: "700" as const, color: c.text },
    roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: "flex-start" as const, marginTop: 4 },
    roleText: { fontSize: 11, fontWeight: "600" as const },
    userEmail: { fontSize: 12, color: c.textSecondary, marginTop: 4 },
    userBranch: { fontSize: 11, color: c.textMuted, marginTop: 1 },
    iconBtn: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
    fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
    overlay: { flex: 1, backgroundColor: "#00000088" },
    sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
    handle: { width: 40, height: 4, backgroundColor: c.border, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
    sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 18, fontWeight: "700" as const, color: c.text },
    label: { fontSize: 13, fontWeight: "600" as const, color: c.textSecondary, marginBottom: 8 },
    input: { backgroundColor: c.cardElevated, borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, color: c.text, borderWidth: 1, borderColor: c.border, marginBottom: 16 },
    lockedInput: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: c.muted, borderRadius: 12, paddingHorizontal: 14, height: 48, marginBottom: 16, borderWidth: 1, borderColor: c.border },
    lockedText: { fontSize: 15, color: c.textMuted },
    chipRow: { flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.cardElevated, borderRadius: 20, borderWidth: 1, borderColor: c.border },
    chipText: { fontSize: 13, color: c.textSecondary },
    resetToggle: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, marginBottom: 8 },
    resetToggleText: { fontSize: 14, fontWeight: "600" as const },
    saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
    saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
    saveBtnText: { fontSize: 16, fontWeight: "700" as const },
    expenseLight: { backgroundColor: c.expenseLight },
    primaryLight: { backgroundColor: c.primaryLight },
  });
}
