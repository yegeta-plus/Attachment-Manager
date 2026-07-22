import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider } from "@/contexts/AuthContext";
import { DataProvider } from "@/contexts/DataContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function ThemedStack() {
  const { c } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.text,
        headerTitleStyle: { fontWeight: "700", color: c.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="more/loans" options={{ title: "Loans", headerBackTitle: "More" }} />
      <Stack.Screen name="more/recurring" options={{ title: "Recurring Payments", headerBackTitle: "More" }} />
      <Stack.Screen name="more/goals" options={{ title: "Goals", headerBackTitle: "More" }} />
      <Stack.Screen name="more/assets" options={{ title: "Assets", headerBackTitle: "More" }} />
      <Stack.Screen name="more/reports" options={{ title: "Reports", headerBackTitle: "More" }} />
      <Stack.Screen name="more/activity" options={{ title: "Activity Log", headerBackTitle: "More" }} />
      <Stack.Screen name="more/users" options={{ title: "User Management", headerBackTitle: "More" }} />
      <Stack.Screen name="more/categories" options={{ title: "Categories", headerBackTitle: "More" }} />
      <Stack.Screen name="more/backup" options={{ title: "Backup & Restore", headerBackTitle: "More" }} />
      <Stack.Screen name="more/receivables" options={{ title: "Receivables", headerBackTitle: "More" }} />
      <Stack.Screen name="more/calendar" options={{ title: "Calendar", headerBackTitle: "More" }} />
      <Stack.Screen name="more/ai-assistant" options={{ title: "AI Assistant", headerBackTitle: "More" }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <DataProvider>
              <QueryClientProvider client={queryClient}>
                <GestureHandlerRootView style={{ flex: 1 }}>
                  <KeyboardProvider>
                    <ThemedStack />
                  </KeyboardProvider>
                </GestureHandlerRootView>
              </QueryClientProvider>
            </DataProvider>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
