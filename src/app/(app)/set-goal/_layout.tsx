import { Stack, useRouter } from "expo-router";

import { OnboardingFormProvider } from "@/features/onboarding/components/onboarding-form-provider";
import { SET_GOAL_STEP_HREFS } from "@/features/onboarding/lib/steps";
import { useThemeColors } from "@/shared/theme/theme";

/**
 * Set Goal on Profile: the onboarding steps for a user who skipped them after registration. The
 * screens and the saving are the same as in `(onboarding)`. That group can't be opened here,
 * because its guard is closed for a user who finished or skipped onboarding, and Set Goal must
 * not reopen it. Each visit starts with an empty draft; Back on step 1 returns to Profile.
 */
export default function SetGoalLayout() {
  const colors = useThemeColors();
  const router = useRouter();

  return (
    <OnboardingFormProvider
      hrefs={SET_GOAL_STEP_HREFS}
      onFinish={() => router.dismissTo("/profile")}
      verifyLostSave
    >
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      />
    </OnboardingFormProvider>
  );
}
