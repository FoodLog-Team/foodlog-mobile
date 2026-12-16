import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { FormProvider, useForm, useFormContext, type DefaultValues } from "react-hook-form";

import {
  nutritionProfileFormSchema,
  type NutritionProfileFormInput,
  type NutritionProfileFormValues,
} from "@/features/profile/lib/validation";

/** Nothing is prefilled: Figma's example values (e.g. "60 cm") are placeholders only. */
const EMPTY_ANSWERS: DefaultValues<NutritionProfileFormInput> = {
  dateOfBirth: { year: "", month: "", day: "" },
  height: "",
  weight: "",
};

/**
 * One form draft for the whole onboarding wizard, kept in the `(onboarding)` layout so the
 * answers survive Back and Continue between steps. It uses the M-05 rules
 * (`nutritionProfileFormSchema`) and submits nothing itself: M-09 sends all answers in one
 * `PATCH /nutrition-profile`. Killing the app drops the draft on purpose: the offer then opens
 * again and the user starts over (see docs/IMPLEMENTATION-PLAN.md, "Onboarding approach").
 */
export function OnboardingFormProvider({ children }: { children: ReactNode }) {
  const form = useForm<NutritionProfileFormInput, unknown, NutritionProfileFormValues>({
    resolver: zodResolver(nutritionProfileFormSchema),
    defaultValues: EMPTY_ANSWERS,
  });
  return <FormProvider {...form}>{children}</FormProvider>;
}

export function useOnboardingForm() {
  return useFormContext<NutritionProfileFormInput, unknown, NutritionProfileFormValues>();
}
