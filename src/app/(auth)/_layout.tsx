import { Stack } from "expo-router";

import { useThemeColors } from "@/shared/theme/theme";

/**
 * Signed-out area: Welcome (`index`), email, login and registration.
 *
 * Welcome must stay the group's `index`: when the session ends on a signed-in screen (or a
 * signed-out app opens at "/"), the root guard falls back to "/", and only an `index` here
 * resolves it. An `initialRouteName` or a top-level `welcome` route ends on "Unmatched route"
 * (see features/app-shell/__tests__/root-navigator-test.tsx).
 */
export default function AuthLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="email" />
      <Stack.Screen name="login" />
      <Stack.Screen name="create-password" />
    </Stack>
  );
}
