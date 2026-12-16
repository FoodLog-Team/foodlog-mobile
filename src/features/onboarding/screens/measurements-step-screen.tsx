import { useRouter } from "expo-router";
import { Controller } from "react-hook-form";

import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";
import { TextField } from "@/shared/ui/text-field";

import { useOnboardingForm } from "../components/onboarding-form-provider";
import { useOnboardingStep } from "../hooks/use-onboarding-step";
import { nextStep, ONBOARDING_STEP_COUNT, stepIndex } from "../lib/steps";

/**
 * Onboarding step 2, Figma `589:2203` ("Your current measurements"). Figma's example "60 cm" is
 * below the backend minimum, so the height placeholder is "170"; nothing is prefilled.
 */
export function MeasurementsStepScreen() {
  const router = useRouter();
  const { control } = useOnboardingForm();
  const { valid, errors } = useOnboardingStep("measurements");

  const onContinue = () => {
    const next = nextStep("measurements");
    if (next === null) {
      // M-08 adds the next step. Until then this development-only flow returns to the onboarding
      // entry; the form draft stays in the layout, so going forward again keeps the answers.
      router.dismissTo("/");
    }
  };

  return (
    <FormScreenLayout
      title="Your current measurements"
      progress={{ index: stepIndex("measurements"), count: ONBOARDING_STEP_COUNT }}
      onBackPress={() => router.back()}
    >
      <Controller
        control={control}
        name="weight"
        render={({ field, fieldState }) => (
          <TextField
            label="Enter your weight"
            placeholder="60"
            suffix="kg"
            keyboardType="decimal-pad"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.isTouched ? errors.weight : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="height"
        render={({ field, fieldState }) => (
          <TextField
            label="Enter your height"
            placeholder="170"
            suffix="cm"
            keyboardType="number-pad"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.isTouched ? errors.height : undefined}
          />
        )}
      />
      <Button label="Continue" disabled={!valid} onPress={onContinue} />
    </FormScreenLayout>
  );
}
