import { useAuth } from "@/contexts/AuthContext";
import colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const c = colors.dark;

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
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
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View style={styles.logoArea}>
            <LinearGradient
              colors={["#00D4AA22", "#00D4AA44"]}
              style={styles.logoCircle}
            >
              <Text style={styles.logoPlus}>+</Text>
            </LinearGradient>
            <Text style={styles.appName}>PlusZone</Text>
            <Text style={styles.tagline}>Your Business Operating System</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.welcomeText}>Welcome back</Text>
            <Text style={styles.subText}>Sign in to continue</Text>

            {/* Email */}
            <View style={[styles.inputWrapper, focusedField === "email" && styles.inputFocused]}>
              <Feather name="mail" size={18} color={focusedField === "email" ? c.primary : c.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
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

            {/* Password */}
            <View style={[styles.inputWrapper, focusedField === "password" && styles.inputFocused]}>
              <Feather name="lock" size={18} color={focusedField === "password" ? c.primary : c.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { flex: 1 }]}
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

            {/* Login Button */}
            <Pressable
              onPress={handleLogin}
              disabled={loading}
              style={({ pressed }) => [styles.loginBtn, pressed && { opacity: 0.8 }]}
            >
              <LinearGradient
                colors={["#00D4AA", "#00A884"]}
                style={styles.loginBtnGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {loading ? (
                  <ActivityIndicator color="#0A0E1A" />
                ) : (
                  <Text style={styles.loginBtnText}>Sign In</Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>

          {/* Demo Accounts */}
          <View style={styles.demoSection}>
            <Text style={styles.demoTitle}>Demo Accounts</Text>
            <View style={styles.demoRow}>
              {(["super_admin", "admin", "employee"] as const).map((role) => (
                <Pressable
                  key={role}
                  style={({ pressed }) => [styles.demoChip, pressed && { opacity: 0.7 }]}
                  onPress={() => fillDemo(role)}
                >
                  <Text style={styles.demoChipText}>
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 24, flexGrow: 1 },
  logoArea: { alignItems: "center", marginBottom: 40 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 24,
    alignItems: "center", justifyContent: "center",
    marginBottom: 16, borderWidth: 1, borderColor: "#00D4AA44",
  },
  logoPlus: { fontSize: 42, fontWeight: "800" as const, color: "#00D4AA", lineHeight: 50 },
  appName: { fontSize: 32, fontWeight: "800" as const, color: "#F0F4FF", letterSpacing: -0.5 },
  tagline: { fontSize: 14, color: "#8899BB", marginTop: 4, letterSpacing: 0.2 },
  card: {
    backgroundColor: "#131926", borderRadius: 20,
    padding: 24, borderWidth: 1, borderColor: "#1E2D40",
    marginBottom: 24,
  },
  welcomeText: { fontSize: 22, fontWeight: "700" as const, color: "#F0F4FF", marginBottom: 4 },
  subText: { fontSize: 14, color: "#8899BB", marginBottom: 28 },
  inputWrapper: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#1C2333", borderRadius: 12,
    borderWidth: 1, borderColor: "#1E2D40",
    marginBottom: 16, paddingHorizontal: 14, height: 52,
  },
  inputFocused: { borderColor: "#00D4AA" },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: "#F0F4FF" },
  eyeBtn: { padding: 4 },
  loginBtn: { marginTop: 8, borderRadius: 14, overflow: "hidden" },
  loginBtnGradient: { height: 52, alignItems: "center", justifyContent: "center" },
  loginBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#0A0E1A" },
  demoSection: { alignItems: "center" },
  demoTitle: { fontSize: 13, color: "#4A5568", marginBottom: 12 },
  demoRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "center" },
  demoChip: {
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: "#1C2333", borderRadius: 20,
    borderWidth: 1, borderColor: "#1E2D40",
  },
  demoChipText: { fontSize: 13, color: "#8899BB" },
});
