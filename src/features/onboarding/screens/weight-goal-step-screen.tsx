import { useRouter } from "expo-router";

import { WEIGHT_GOAL_OPTIONS } from "@/features/profile/lib/options";
import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";

import { OptionCards } from "../components/option-cards";
import { useOnboardingStep } from "../hooks/use-onboarding-step";
import { ONBOARDING_STEP_COUNT, stepIndex } from "../lib/steps";

const TITLE = "Choose your goal to set your daily calorie target.";

/**
 * Onboarding step 4, the last one, Figma `688:1558` (nothing selected) and `688:1619` (one
 * selected): three weight goals, Continue pinned to the bottom.
 */
export function WeightGoalStepScreen() {
  const router = useRouter();
  const { valid } = useOnboardingStep("weight-goal");

  // M-09 replaces this: send all six answers in one PATCH, then finishOnboarding(). Until then the
  // development-only flow returns to the onboarding entry; the form draft keeps every answer.
  const onContinue = () => router.dismissTo("/");

  return (
    <FormScreenLayout
      title={TITLE}
      progress={{ index: stepIndex("weight-goal"), count: ONBOARDING_STEP_COUNT }}
      onBackPress={() => router.back()}
      footer={<Button label="Continue" disabled={!valid} onPress={onContinue} />}
    >
      <OptionCards name="weightGoal" options={WEIGHT_GOAL_OPTIONS} accessibilityLabel={TITLE} />
    </FormScreenLayout>
  );
}
