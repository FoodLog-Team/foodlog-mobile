import type { Href } from "expo-router";

import type { NutritionProfileFormInput } from "@/features/profile/lib/validation";

/**
 * The onboarding wizard's steps, in order: M-07 built the first two, M-08 the last two. M-09
 * submits after the last one.
 */
export const ONBOARDING_STEPS = ["basics", "measurements", "activity", "weight-goal"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** All steps of the designed wizard. Shown by the step indicator. */
export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;

/** The form fields each step collects. */
export const STEP_FIELDS = {
  basics: ["dateOfBirth", "sex"],
  measurements: ["weight", "height"],
  activity: ["activityLevel"],
  "weight-goal": ["weightGoal"],
} as const satisfies Record<OnboardingStep, readonly (keyof NutritionProfileFormInput)[]>;

export function stepIndex(step: OnboardingStep): number {
  return ONBOARDING_STEPS.indexOf(step);
}

export type StepHrefs = Readonly<Record<OnboardingStep, Href>>;

/** The steps right after registration, in the `(onboarding)` group. */
export const REGISTRATION_STEP_HREFS: StepHrefs = {
  basics: "/basics",
  measurements: "/measurements",
  activity: "/activity",
  "weight-goal": "/weight-goal",
};

/** The same steps opened with Set Goal on Profile, in `(app)/set-goal`. */
export const SET_GOAL_STEP_HREFS: StepHrefs = {
  basics: "/set-goal/basics",
  measurements: "/set-goal/measurements",
  activity: "/set-goal/activity",
  "weight-goal": "/set-goal/weight-goal",
};

/** The step after `step`, or `null` after the last one. */
export function nextStep(step: OnboardingStep): OnboardingStep | null {
  return ONBOARDING_STEPS[stepIndex(step) + 1] ?? null;
}
