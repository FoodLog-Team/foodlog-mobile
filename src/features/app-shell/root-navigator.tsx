import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { useThemeColors } from "@/shared/theme/theme";

/** Shows the signed-in app or the auth flow, depending on the session. */
export function RootNavigator() {
  const { status } = useAuth();
  const colors = useThemeColors();

  useEffect(() => {
    if (status !== "loading") {
      void SplashScreen.hideAsync();
    }
  }, [status]);

  if (status === "loading") {
    return null;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* Signed-in app. */}
      <Stack.Protected guard={status === "signedIn"}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* Welcome, email, login and registration. */}
      <Stack.Protected guard={status === "signedOut"}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Developer-only UI kit gallery; not part of release builds' navigation. */}
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="(dev)/ui-kit" />
      </Stack.Protected>
    </Stack>
  );
}
