import { useWatch } from "react-hook-form";

import { nutritionProfileFormSchema } from "@/features/profile/lib/validation";

import { useOnboardingForm } from "../components/onboarding-form-provider";
import { STEP_FIELDS, type OnboardingStep } from "../lib/steps";

type StepField = (typeof STEP_FIELDS)[OnboardingStep][number];

export interface OnboardingStepState {
  /** Every field of the step passes the M-05 rules, so Continue is enabled. */
  valid: boolean;
  /** The rule's message for each invalid field, whether or not it should be shown yet. */
  errors: Partial<Record<StepField, string>>;
}

/**
 * Validates one step's fields with the field schemas of `nutritionProfileFormSchema` (M-05), on
 * every change. Screens decide when to show a message (e.g. after the user left the field).
 */
export function useOnboardingStep(step: OnboardingStep): OnboardingStepState {
  const { control } = useOnboardingForm();
  const values = useWatch({ control });
  const errors: Partial<Record<StepField, string>> = {};

  for (const field of STEP_FIELDS[step]) {
    const result = nutritionProfileFormSchema.shape[field].safeParse(values[field]);
    if (!result.success) {
      errors[field] = result.error.issues[0]?.message;
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
