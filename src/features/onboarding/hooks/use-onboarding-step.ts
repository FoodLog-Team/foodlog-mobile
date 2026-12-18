import { useEffect, useRef } from "react";
import { useFormState, useWatch } from "react-hook-form";

import { nutritionProfileFormSchema } from "@/features/profile/lib/validation";

import { useOnboardingForm } from "../components/onboarding-form-provider";
import { STEP_FIELDS, type OnboardingStep } from "../lib/steps";
import { SERVER_ERROR_TYPE } from "./use-submit-onboarding";

type StepField = (typeof STEP_FIELDS)[OnboardingStep][number];

export interface OnboardingStepState {
  /**
   * Every field of the step passes the M-05 rules and has no error from the backend, so Continue
   * is enabled.
   */
  valid: boolean;
  /** The rule's message for each invalid field, whether or not it should be shown yet. */
  errors: Partial<Record<StepField, string>>;
  /**
   * Messages the backend returned for the step's fields when saving (M-09). Shown right away;
   * each one disappears as soon as its field changes.
   */
  serverErrors: Partial<Record<StepField, string>>;
}

/**
 * Validates one step's fields with the field schemas of `nutritionProfileFormSchema` (M-05), on
 * every change, and reads the backend's errors for them. Screens decide when to show a message
 * (e.g. after the user left the field).
 */
export function useOnboardingStep(step: OnboardingStep): OnboardingStepState {
  const { control, clearErrors } = useOnboardingForm();
  const values = useWatch({ control });
  const { errors: formErrors } = useFormState({ control, name: STEP_FIELDS[step] });
  // The value each server error was given for, to clear the error once the user changes it.
  const rejected = useRef(new Map<StepField, string>());
  const errors: Partial<Record<StepField, string>> = {};
  const serverErrors: Partial<Record<StepField, string>> = {};

  for (const field of STEP_FIELDS[step]) {
    const result = nutritionProfileFormSchema.shape[field].safeParse(values[field]);
    if (!result.success) {
      errors[field] = result.error.issues[0]?.message;
    }
    const formError = formErrors[field];
    if (formError?.type === SERVER_ERROR_TYPE && typeof formError.message === "string") {
      serverErrors[field] = formError.message;
    }
  }

  const serverErrorFields = Object.keys(serverErrors) as StepField[];
  const snapshot = JSON.stringify(STEP_FIELDS[step].map((field) => values[field]));

  useEffect(() => {
    const current = (field: StepField) => JSON.stringify(values[field] ?? null);
    for (const field of serverErrorFields) {
      const previous = rejected.current.get(field);
      if (previous === undefined) {
        rejected.current.set(field, current(field));
      } else if (previous !== current(field)) {
        rejected.current.delete(field);
        clearErrors(field);
      }
    }
    // Forget fields whose server error is gone (cleared here or by revalidation).
    for (const field of [...rejected.current.keys()]) {
      if (!serverErrorFields.includes(field)) {
        rejected.current.delete(field);
      }
    }
    // `snapshot` covers the values; the arrays are rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, serverErrorFields.join(","), clearErrors]);

  return {
    valid: Object.keys(errors).length === 0 && serverErrorFields.length === 0,
    errors,
    serverErrors,
  };
}
