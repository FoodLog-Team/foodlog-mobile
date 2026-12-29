import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";

import { BirthDateInput } from "@/features/profile/components/birth-date-input";
import { SexOptions } from "@/features/profile/components/sex-options";
import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";

import { useOnboardingFlow, useOnboardingForm } from "../components/onboarding-form-provider";
import { useOnboardingStep } from "../hooks/use-onboarding-step";
import { ONBOARDING_STEP_COUNT, stepIndex } from "../lib/steps";

/**
 * Onboarding step 1, Figma `551:1608` (empty) and `561:1909` (filled, Male selected): title, date
 * of birth, sex, then Continue 24 below the cards (not pinned to the bottom).
 */
export function BasicsStepScreen() {
  const router = useRouter();
  const { hrefs } = useOnboardingFlow();
  const { control } = useOnboardingForm();
  const { valid, errors, serverErrors } = useOnboardingStep("basics");
  const date = useWatch({ control, name: "dateOfBirth" });
  const [leftDate, setLeftDate] = useState(false);

  // Show the date's message once all three parts are typed or the user left the year, so a
  // disabled Continue always comes with a reason (e.g. under 18), but not while typing. A message
  // from the backend (M-09: it checks 18+ against its own date) shows right away.
  const dateTyped = Boolean(date?.month && date?.day && date?.year?.length === 4);
  const dateError =
    serverErrors.dateOfBirth ?? (dateTyped || leftDate ? errors.dateOfBirth : undefined);

  return (
    <FormScreenLayout
      title="Let's start with the basics"
      progress={{ index: stepIndex("basics"), count: ONBOARDING_STEP_COUNT }}
      onBackPress={() => router.back()}
    >
      <Controller
        control={control}
        name="dateOfBirth"
        render={({ field }) => (
          <BirthDateInput
            label="Enter your date of birth"
            value={field.value}
            onChange={field.onChange}
            onBlur={(part) => {
              field.onBlur();
              if (part === "year") {
                setLeftDate(true);
              }
            }}
            error={dateError}
          />
        )}
      />
      <Controller
        control={control}
        name="sex"
        render={({ field }) => (
          <SexOptions
            label="What is your sex?"
            value={field.value}
            onChange={field.onChange}
            error={serverErrors.sex}
          />
        )}
      />
      <Button
        label="Continue"
        disabled={!valid}
        onPress={() => router.push(hrefs.measurements)}
        className="mt-2"
      />
    </FormScreenLayout>
  );
}
