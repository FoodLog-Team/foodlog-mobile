import { useRouter } from "expo-router";

import { ACTIVITY_LEVEL_OPTIONS } from "@/features/profile/lib/options";
import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";

import { useOnboardingFlow } from "../components/onboarding-form-provider";
import { OptionCards } from "../components/option-cards";
import { useOnboardingStep } from "../hooks/use-onboarding-step";
import { nextStep, ONBOARDING_STEP_COUNT, stepIndex } from "../lib/steps";

const TITLE = "What's your activity level?";

/**
 * Onboarding step 3, Figma `610:2522` (nothing selected) and `684:1454` (one selected): four
 * activity levels, Continue pinned to the bottom.
 */
export function ActivityStepScreen() {
  const router = useRouter();
  const { hrefs } = useOnboardingFlow();
  const { valid, serverErrors } = useOnboardingStep("activity");

  const onContinue = () => {
    const next = nextStep("activity");
    if (next) {
      router.push(hrefs[next]);
    }
  };

  return (
    <FormScreenLayout
      title={TITLE}
      progress={{ index: stepIndex("activity"), count: ONBOARDING_STEP_COUNT }}
      onBackPress={() => router.back()}
      footer={<Button label="Continue" disabled={!valid} onPress={onContinue} />}
    >
      <OptionCards
        name="activityLevel"
        options={ACTIVITY_LEVEL_OPTIONS}
        accessibilityLabel={TITLE}
        error={serverErrors.activityLevel}
      />
    </FormScreenLayout>
  );
}
