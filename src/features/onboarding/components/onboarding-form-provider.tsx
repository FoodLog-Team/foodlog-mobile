import { zodResolver } from "@hookform/resolvers/zod";
import { createContext, useContext, type ReactNode } from "react";
import { FormProvider, useForm, useFormContext, type DefaultValues } from "react-hook-form";

import {
  nutritionProfileFormSchema,
  type NutritionProfileFormInput,
  type NutritionProfileFormValues,
} from "@/features/profile/lib/validation";

import type { StepHrefs } from "../lib/steps";

/** Nothing is prefilled: Figma's example values (e.g. "60 cm") are placeholders only. */
const EMPTY_ANSWERS: DefaultValues<NutritionProfileFormInput> = {
  dateOfBirth: { year: "", month: "", day: "" },
  height: "",
  weight: "",
};

/** What differs between the places that open the steps: registration, and Set Goal on Profile. */
export interface OnboardingFlow {
  hrefs: StepHrefs;
  /** Runs after the answers are saved. */
  onFinish: () => void | Promise<void>;
  /** Leaves without saving, offered after a failed save. Without it there is no skip button. */
  onSkip?: () => void | Promise<void>;
  /** After a save with an uncertain result, check the profile before reporting a failure. */
  verifyLostSave?: boolean;
}

const OnboardingFlowContext = createContext<OnboardingFlow | null>(null);

/**
 * One form draft for the whole onboarding wizard, kept in the layout around the steps so the
 * answers survive Back and Continue between steps. It uses the M-05 rules
 * (`nutritionProfileFormSchema`) and submits nothing itself: M-09 sends all answers in one
 * `PATCH /nutrition-profile`. Killing the app drops the draft on purpose: the user then starts
 * over (see docs/IMPLEMENTATION-PLAN.md, "Onboarding approach").
 */
export function OnboardingFormProvider({
  children,
  ...flow
}: OnboardingFlow & { children: ReactNode }) {
  const form = useForm<NutritionProfileFormInput, unknown, NutritionProfileFormValues>({
    resolver: zodResolver(nutritionProfileFormSchema),
    defaultValues: EMPTY_ANSWERS,
  });
  return (
    <OnboardingFlowContext.Provider value={flow}>
      <FormProvider {...form}>{children}</FormProvider>
    </OnboardingFlowContext.Provider>
  );
}

export function useOnboardingFlow(): OnboardingFlow {
  const flow = useContext(OnboardingFlowContext);
  if (!flow) {
    throw new Error("useOnboardingFlow must be used inside OnboardingFormProvider");
  }
  return flow;
}

export function useOnboardingForm() {
  return useFormContext<NutritionProfileFormInput, unknown, NutritionProfileFormValues>();
}
