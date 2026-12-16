import type { NutritionProfileFormInput } from "@/features/profile/lib/validation";

/**
 * The onboarding wizard's steps, in order. M-07 builds the first two; M-08 adds "activity" and
 * "weight-goal", and M-09 submits after the last one.
 */
export const ONBOARDING_STEPS = ["basics", "measurements"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** All steps of the designed wizard, including those M-08 adds. Shown by the step indicator. */
export const ONBOARDING_STEP_COUNT = 4;

/** The form fields each step collects. */
export const STEP_FIELDS = {
  basics: ["dateOfBirth", "sex"],
  measurements: ["weight", "height"],
} as const satisfies Record<OnboardingStep, readonly (keyof NutritionProfileFormInput)[]>;

export function stepIndex(step: OnboardingStep): number {
  return ONBOARDING_STEPS.indexOf(step);
}

/** The step after `step`, or `null` after the last built step. */
export function nextStep(step: OnboardingStep): OnboardingStep | null {
  return ONBOARDING_STEPS[stepIndex(step) + 1] ?? null;
}
