import { useRouter } from "expo-router";
import { Controller } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";
import { TextField } from "@/shared/ui/text-field";

import { useOnboardingFlow, useOnboardingForm } from "../components/onboarding-form-provider";
import { useOnboardingStep } from "../hooks/use-onboarding-step";
import { nextStep, ONBOARDING_STEP_COUNT, stepIndex } from "../lib/steps";

/**
 * Onboarding step 2, Figma `589:2203` ("Your current measurements"): two 48-tall fields and
 * Continue, 24 apart [C]. Figma's example "60 cm" is below the backend minimum, so the height
 * placeholder is "170"; nothing is prefilled.
 */
export function MeasurementsStepScreen() {
  const router = useRouter();
  const { hrefs } = useOnboardingFlow();
  const { control } = useOnboardingForm();
  const { valid, errors, serverErrors } = useOnboardingStep("measurements");

  const onContinue = () => {
    const next = nextStep("measurements");
    if (next) {
      router.push(hrefs[next]);
    }
  };

  return (
    <FormScreenLayout
      title="Your current measurements"
      progress={{ index: stepIndex("measurements"), count: ONBOARDING_STEP_COUNT }}
      onBackPress={() => router.back()}
    >
      <View className="gap-6">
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
              error={serverErrors.weight ?? (fieldState.isTouched ? errors.weight : undefined)}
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
              error={serverErrors.height ?? (fieldState.isTouched ? errors.height : undefined)}
            />
          )}
        />
        <Button label="Continue" disabled={!valid} onPress={onContinue} />
      </View>
    </FormScreenLayout>
  );
}
