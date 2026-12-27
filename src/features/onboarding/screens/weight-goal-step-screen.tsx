import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { BackHandler, View } from "react-native";

import { WEIGHT_GOAL_OPTIONS } from "@/features/profile/lib/options";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";

import { OptionCards } from "../components/option-cards";
import { useOnboardingStep } from "../hooks/use-onboarding-step";
import { useSubmitOnboarding } from "../hooks/use-submit-onboarding";
import { ONBOARDING_STEP_COUNT, stepIndex } from "../lib/steps";

const TITLE = "Choose your goal to set your daily calorie target.";

/**
 * Onboarding step 4, the last one, Figma `688:1558` (nothing selected) and `688:1619` (one
 * selected): three weight goals, Continue pinned to the bottom. Continue saves all answers and
 * finishes the flow (M-09, `useSubmitOnboarding`). While it runs, Back is blocked (header
 * arrow, Android back, iOS swipe), so the user can't leave a half-finished save.
 *
 * Figma has no error state for this screen [U]: a failed save shows the message above Continue,
 * Continue retries, and after registration "Skip for now" finishes without saving.
 */
export function WeightGoalStepScreen() {
  const router = useRouter();
  const { valid, serverErrors } = useOnboardingStep("weight-goal");
  const { submit, skip, busy, errorMessage } = useSubmitOnboarding();

  useEffect(() => {
    if (!busy) {
      return;
    }
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => subscription.remove();
  }, [busy]);

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <FormScreenLayout
        title={TITLE}
        progress={{ index: stepIndex("weight-goal"), count: ONBOARDING_STEP_COUNT }}
        onBackPress={() => {
          if (!busy) {
            router.back();
          }
        }}
        footer={
          <View className="gap-2">
            {errorMessage ? (
              <AppText
                variant="small"
                tone="danger"
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                {errorMessage}
              </AppText>
            ) : null}
            <Button
              label="Continue"
              disabled={!valid}
              loading={busy}
              onPress={() => void submit()}
            />
            {errorMessage && skip ? (
              <Button
                label="Skip for now"
                variant="ghost"
                disabled={busy}
                onPress={() => void skip()}
              />
            ) : null}
          </View>
        }
      >
        <OptionCards
          name="weightGoal"
          options={WEIGHT_GOAL_OPTIONS}
          accessibilityLabel={TITLE}
          error={serverErrors.weightGoal}
        />
      </FormScreenLayout>
    </>
  );
}
