import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { useThemeColors } from "@/shared/theme/theme";

/**
 * Shows the auth flow, onboarding or the signed-in app, depending on the session. Exactly one
 * of the three groups is available at a time, and each has its own `index`, so "/" always
 * resolves to the right entry: Welcome, the onboarding offer, or Scan Food.
 *
 * Every guard names that entry group in `redirectTo`. When the session changes while a screen
 * that is now guarded is shown (registration, finishing onboarding, logout, a lost session),
 * the stack moves there explicitly. Without it, Expo Router picks the first unguarded route in
 * its own sort order, and in development `(dev)/ui-kit` ties with `(onboarding)` and wins, so
 * registration opened the UI kit.
 */
export function RootNavigator() {
  const { status, needsOnboarding } = useAuth();
  const colors = useThemeColors();

  useEffect(() => {
    if (status !== "loading") {
      void SplashScreen.hideAsync();
    }
  }, [status]);

  if (status === "loading") {
    return null;
  }

  const entry =
    status === "signedOut" ? "/(auth)" : needsOnboarding ? "/(onboarding)" : "/(app)/(drawer)";

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* Signed-in app. */}
      <Stack.Protected guard={status === "signedIn" && !needsOnboarding} redirectTo={entry}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* "Set up or skip" offer and profile steps, right after registration only. */}
      <Stack.Protected guard={status === "signedIn" && needsOnboarding} redirectTo={entry}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      {/* Welcome, email, login and registration. */}
      <Stack.Protected guard={status === "signedOut"} redirectTo={entry}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Developer-only UI kit gallery; not part of release builds' navigation. */}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="(dev)/ui-kit" />
      </Stack.Protected>
    </Stack>
  );
}
