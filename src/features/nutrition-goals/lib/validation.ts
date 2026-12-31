import { z } from "zod";

import type { CustomNutritionTargetRequest, NutritionTarget } from "../api/types";

/**
 * Form rules for a custom target, mirroring backend `CustomNutritionTargetRequestDto` (backend
 * `6f9a5d0`). They give early feedback only: the backend validates every request again, so its
 * `fieldErrors` must still be shown.
 */

export const CUSTOM_TARGET_MESSAGES = {
  protein: "Protein must be between 1 and 500 g.",
  fats: "Fat must be between 1 and 500 g.",
  carbs: "Carbs must be between 1 and 1,000 g.",
} as const;

/** Whole grams from 1 to `max`. Decimals are rejected, never rounded. */
const grams = (max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((text, ctx) => {
      const value = Number(text);
      if (!/^\d+$/.test(text) || value < 1 || value > max) {
        ctx.issues.push({ code: "custom", message, input: text });
        return z.NEVER;
      }
      return value;
    });

export const customTargetFormSchema = z.object({
  protein: grams(500, CUSTOM_TARGET_MESSAGES.protein),
  fats: grams(500, CUSTOM_TARGET_MESSAGES.fats),
  carbs: grams(1000, CUSTOM_TARGET_MESSAGES.carbs),
}) satisfies z.ZodType<CustomNutritionTargetRequest, unknown>;

/** What the user typed, as text. */
export type CustomTargetFormInput = Record<keyof CustomNutritionTargetRequest, string>;

/** Fills the form with the grams of the saved target, custom or recommended. */
export function toCustomTargetFormInput(target: NutritionTarget): CustomTargetFormInput {
  return {
    protein: String(target.protein),
    fats: String(target.fats),
    carbs: String(target.carbs),
  };
}

/**
 * The calories the backend will store for these grams (`NutritionTargetService.saveCustom`). The one
 * nutrition value the app calculates itself: the user needs it before anything is saved.
 */
export function getCustomKcal({ protein, fats, carbs }: CustomNutritionTargetRequest): number {
  return protein * 4 + fats * 9 + carbs * 4;
}

/** The backend checks this limit only in the database and answers with a 500 (BE-03). */
export function isKcalAllowed(kcal: number): boolean {
  return kcal >= 800 && kcal <= 8000;
}
