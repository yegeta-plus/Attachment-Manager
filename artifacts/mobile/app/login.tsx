import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform,
  Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);

  const handleLogin = async () => {
    setError("");
    if (!email.trim() || !password.trim()) {
      setError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const success = await login(email.trim(), password.trim());
    setLoading(false);
    if (success) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError("Incorrect email or password.");
    }
  };

  const fillDemo = (type: "super_admin" | "admin" | "employee") => {
    const accounts = {
      super_admin: { email: "superadmin@pluszone.com", password: "admin123" },
      admin: { email: "admin@pluszone.com", password: "admin123" },
      employee: { email: "user@pluszone.com", password: "user123" },
    };
    setEmail(accounts[type].email);
    setPassword(accounts[type].password);
    setError("");
    Haptics.selectionAsync();
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <LinearGradient
        colors={[c.primary + "18", "transparent"]}
        style={styles.topGlow}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.inner, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.logoArea}>
            <LinearGradient
              colors={[c.primary, c.primary + "99"]}
              style={styles.logoBox}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.logoPlus}>+</Text>
            </LinearGradient>
            <Text style={[styles.appName, { color: c.text }]}>PlusZone</Text>
            <Text style={[styles.tagline, { color: c.textMuted }]}>Business Operating System</Text>
          </View>

          <View style={[styles.formCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[styles.formTitle, { color: c.text }]}>Sign In</Text>

            {error !== "" && (
              <View style={[styles.errorBox, { backgroundColor: "#EF444420", borderColor: "#EF444460" }]}>
                <Feather name="alert-circle" size={14} color="#EF4444" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={[
              styles.inputRow,
              { backgroundColor: c.cardElevated, borderColor: focusedField === "email" ? c.primary : c.border },
            ]}>
              <Feather name="mail" size={17} color={focusedField === "email" ? c.primary : c.textMuted} />
              <TextInput
                style={[styles.input, { color: c.text }]}
                placeholder="Email address"
                placeholderTextColor={c.textMuted}
                value={email}
                onChangeText={(v) => { setEmail(v); setError(""); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                returnKeyType="next"
              />
            </View>

            <View style={[
              styles.inputRow,
              { backgroundColor: c.cardElevated, borderColor: focusedField === "password" ? c.primary : c.border },
            ]}>
              <Feather name="lock" size={17} color={focusedField === "password" ? c.primary : c.textMuted} />
              <TextInput
                style={[styles.input, { flex: 1, color: c.text }]}
                placeholder="Password"
                placeholderTextColor={c.textMuted}
                value={password}
                onChangeText={(v) => { setPassword(v); setError(""); }}
                secureTextEntry={!showPassword}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField(null)}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                <Feather name={showPassword ? "eye-off" : "eye"} size={17} color={c.textMuted} />
              </Pressable>
            </View>

            <Pressable
              onPress={handleLogin}
              disabled={loading}
              style={({ pressed }) => [styles.signInBtn, pressed && { opacity: 0.85 }]}
            >
              <LinearGradient
                colors={[c.primary, c.primary + "CC"]}
                style={styles.signInGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.signInText}>Sign In</Text>}
              </LinearGradient>
            </Pressable>
          </View>

          <View style={styles.demoArea}>
            <View style={styles.demoRow}>
              <View style={[styles.demoDivider, { backgroundColor: c.border }]} />
              <Text style={[styles.demoLabel, { color: c.textMuted }]}>Demo accounts</Text>
              <View style={[styles.demoDivider, { backgroundColor: c.border }]} />
            </View>
            <View style={styles.demoChips}>
              {(["super_admin", "admin", "employee"] as const).map((role) => (
                <Pressable
                  key={role}
                  onPress={() => fillDemo(role)}
                  style={({ pressed }) => [
                    styles.demoChip,
                    { backgroundColor: c.card, borderColor: c.border },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={[styles.demoChipText, { color: c.textSecondary }]}>
                    {role === "super_admin" ? "Super Admin" : role === "admin" ? "Admin" : "Employee"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    topGlow: { position: "absolute", top: 0, left: 0, right: 0, height: 280 },
    inner: { flex: 1, paddingHorizontal: 24, justifyContent: "center", gap: 24 },
    logoArea: { alignItems: "center", gap: 10 },
    logoBox: { width: 72, height: 72, borderRadius: 22, alignItems: "center", justifyContent: "center" },
    logoPlus: { fontSize: 40, fontWeight: "800" as const, color: "#fff", lineHeight: 48 },
    appName: { fontSize: 30, fontWeight: "800" as const, letterSpacing: -0.5 },
    tagline: { fontSize: 13, letterSpacing: 0.2 },
    formCard: { borderRadius: 24, padding: 24, borderWidth: 1, gap: 0 },
    formTitle: { fontSize: 20, fontWeight: "700" as const, marginBottom: 20 },
    errorBox: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, borderWidth: 1, padding: 12, marginBottom: 14 },
    errorText: { color: "#EF4444", fontSize: 13, flex: 1 },
    inputRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
      borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, height: 52, marginBottom: 12,
    },
    input: { flex: 1, fontSize: 15 },
    signInBtn: { marginTop: 8, borderRadius: 14, overflow: "hidden" },
    signInGrad: { height: 52, alignItems: "center", justifyContent: "center" },
    signInText: { color: "#fff", fontSize: 16, fontWeight: "700" as const },
    demoArea: { gap: 14 },
    demoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    demoDivider: { flex: 1, height: 1 },
    demoLabel: { fontSize: 12 },
    demoChips: { flexDirection: "row", gap: 8, justifyContent: "center" },
    demoChip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
    demoChipText: { fontSize: 12, fontWeight: "500" as const },
  });
}
