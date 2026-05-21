import { useAuth } from "@/contexts/AuthContext";
import { Redirect } from "expo-router";
import { View, ActivityIndicator, useColorScheme } from "react-native";
import colors from "@/constants/colors";

export default function Index() {
  const { user, loading } = useAuth();
  const scheme = useColorScheme();
  const c = scheme === "dark" ? colors.dark : colors.dark;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={c.primary} size="large" />
      </View>
    );
  }
  if (!user) return <Redirect href="/login" />;
  return <Redirect href="/(tabs)" />;
}
