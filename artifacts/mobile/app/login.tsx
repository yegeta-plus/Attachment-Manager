import { useAuth } from "@/contexts/AuthContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { c, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Missing Info", "Please enter email and password.");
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
      Alert.alert("Login Failed", "Invalid email or password. Try a demo account below.");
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
    Haptics.selectionAsync();
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.logoArea}>
            <LinearGradient
              colors={isDark ? ["#00D4AA22", "#00D4AA44"] : ["#00B89422", "#00B89444"]}
              style={[styles.logoCircle, { borderColor: c.primary + "44" }]}
            >
              <Text style={[styles.logoPlus, { color: c.primary }]}>+</Text>
            </LinearGradient>
            <Text style={[styles.appName, { color: c.text }]}>PlusZone</Text>
            <Text style={[styles.tagline, { color: c.textSecondary }]}>Your Business Operating System</Text>
          </View>

          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[styles.welcomeText, { color: c.text }]}>Welcome back</Text>
            <Text style={[styles.subText, { color: c.textSecondary }]}>Sign in to continue</Text>

            <View style={[styles.inputWrapper, { backgroundColor: c.cardElevated, borderColor: focusedField === "email" ? c.primary : c.border }]}>
              <Feather name="mail" size={18} color={focusedField === "email" ? c.primary : c.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: c.text }]}
                placeholder="Email address"
                placeholderTextColor={c.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                returnKeyType="next"
              />
            </View>

            <View style={[styles.inputWrapper, { backgroundColor: c.cardElevated, borderColor: focusedField === "password" ? c.primary : c.border }]}>
              <Feather name="lock" size={18} color={focusedField === "password" ? c.primary : c.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { flex: 1, color: c.text }]}
                placeholder="Password"
                placeholderTextColor={c.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField(null)}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Feather name={showPassword ? "eye-off" : "eye"} size={18} color={c.textMuted} />
              </Pressable>
            </View>

            <Pressable onPress={handleLogin} disabled={loading} style={({ pressed }) => [styles.loginBtn, pressed && { opacity: 0.8 }]}>
              <LinearGradient
                colors={[c.primary, c.primary + "CC"]}
                style={styles.loginBtnGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {loading ? (
                  <ActivityIndicator color={c.primaryForeground} />
                ) : (
                  <Text style={[styles.loginBtnText, { color: c.primaryForeground }]}>Sign In</Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>

          <View style={styles.demoSection}>
            <Text style={[styles.demoTitle, { color: c.textMuted }]}>Demo Accounts</Text>
            <View style={styles.demoRow}>
              {(["super_admin", "admin", "employee"] as const).map((role) => (
                <Pressable
                  key={role}
                  style={({ pressed }) => [styles.demoChip, { backgroundColor: c.cardElevated, borderColor: c.border }, pressed && { opacity: 0.7 }]}
                  onPress={() => fillDemo(role)}
                >
                  <Text style={[styles.demoChipText, { color: c.textSecondary }]}>
                    {role === "super_admin" ? "Super Admin" : role === "admin" ? "Admin" : "Employee"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    scroll: { paddingHorizontal: 24, flexGrow: 1 },
    logoArea: { alignItems: "center", marginBottom: 40 },
    logoCircle: { width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 16, borderWidth: 1 },
    logoPlus: { fontSize: 42, fontWeight: "800" as const, lineHeight: 50 },
    appName: { fontSize: 32, fontWeight: "800" as const, letterSpacing: -0.5 },
    tagline: { fontSize: 14, marginTop: 4, letterSpacing: 0.2 },
    card: { borderRadius: 20, padding: 24, borderWidth: 1, marginBottom: 24 },
    welcomeText: { fontSize: 22, fontWeight: "700" as const, marginBottom: 4 },
    subText: { fontSize: 14, marginBottom: 28 },
    inputWrapper: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, marginBottom: 16, paddingHorizontal: 14, height: 52 },
    inputIcon: { marginRight: 10 },
    input: { flex: 1, fontSize: 15 },
    eyeBtn: { padding: 4 },
    loginBtn: { marginTop: 8, borderRadius: 14, overflow: "hidden" },
    loginBtnGradient: { height: 52, alignItems: "center", justifyContent: "center" },
    loginBtnText: { fontSize: 16, fontWeight: "700" as const },
    demoSection: { alignItems: "center" },
    demoTitle: { fontSize: 13, marginBottom: 12 },
    demoRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" as const, justifyContent: "center" },
    demoChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
    demoChipText: { fontSize: 13 },
  });
}
