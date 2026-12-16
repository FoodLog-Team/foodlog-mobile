import { Stack } from "expo-router";

import { useThemeColors } from "@/shared/theme/theme";

/**
 * Onboarding area, open only right after registration (see RootNavigator). Like Welcome in
 * `(auth)`, the entry must stay the group's `index`: the root guard opens "/" when the session
 * switches into onboarding, and only an `index` here resolves it. The steps (M-07, M-08) join
 * this stack later.
 */
export default function OnboardingLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
    </Stack>
  );
}
