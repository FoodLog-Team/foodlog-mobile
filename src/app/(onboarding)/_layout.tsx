import { Stack } from "expo-router";

import { OnboardingFormProvider } from "@/features/onboarding/components/onboarding-form-provider";
import { useThemeColors } from "@/shared/theme/theme";

/**
 * Onboarding area, open only right after registration (see RootNavigator). Like Welcome in
 * `(auth)`, the entry must stay the group's `index`: the root guards redirect to
 * `/(onboarding)` when the session switches into onboarding, and that resolves to this `index`.
 *
 * The form draft lives here, around the stack, so answers survive moving between the steps.
 * The entry is the "Set up or skip" offer (M-10); "Set Goal" starts the four steps, and the last
 * one saves the answers (M-09).
 */
export default function OnboardingLayout() {
  const colors = useThemeColors();

  return (
    <OnboardingFormProvider>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="basics" />
        <Stack.Screen name="measurements" />
        <Stack.Screen name="activity" />
        <Stack.Screen name="weight-goal" />
      </Stack>
    </OnboardingFormProvider>
  );
}
