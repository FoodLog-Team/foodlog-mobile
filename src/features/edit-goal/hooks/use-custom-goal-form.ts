import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import type {
  CustomNutritionTargetRequest,
  NutritionTarget,
} from "@/features/nutrition-goals/api/types";
import {
  customTargetFormSchema,
  getCustomKcal,
  isKcalAllowed,
  toCustomTargetFormInput,
  type CustomTargetFormInput,
} from "@/features/nutrition-goals/lib/validation";
import { ApiError } from "@/shared/api/errors";

export type CustomGoalField = keyof CustomNutritionTargetRequest;

const FIELDS: readonly CustomGoalField[] = ["protein", "fats", "carbs"];

/** Marks an error the backend reported. It shows at once and stays until its field changes. */
const SERVER_ERROR_TYPE = "server";

export function hasSameGrams(a: CustomNutritionTargetRequest, b: CustomNutritionTargetRequest) {
  return FIELDS.every((field) => a[field] === b[field]);
}

/**
 * The three fields of the Custom goal. They start with the grams of `target` as it is when the
 * screen opens: the user's own, or the recommended ones. A later refetch changes neither the fields
 * nor the comparison. The text stays exactly as typed, also while the other tab is shown.
 */
export function useCustomGoalForm(target: NutritionTarget) {
  const [initial] = useState<CustomNutritionTargetRequest>(target);
  const { control, formState, getValues, setError, setValue } = useForm<
    CustomTargetFormInput,
    unknown,
    CustomNutritionTargetRequest
  >({
    resolver: zodResolver(customTargetFormSchema),
    mode: "onChange",
    defaultValues: toCustomTargetFormInput(target),
  });
  const { errors, touchedFields } = formState;
  const values = useWatch({ control });

  const parsed = customTargetFormSchema.safeParse(values);
  /** The typed grams, or `null` while a field is empty or invalid. */
  const grams = parsed.success ? parsed.data : null;
  const kcal = grams && getCustomKcal(grams);

  return {
    control,
    grams,
    /** The live total, or `null` while there is none. */
    kcal,
    isOutOfRange: kcal !== null && !isKcalAllowed(kcal),
    isValid: kcal !== null && isKcalAllowed(kcal) && Object.keys(errors).length === 0,
    /** Compared as numbers: "0100" isn't a change of 100, but invalid text always is one. */
    hasDraft: grams === null || !hasSameGrams(grams, initial),
    /** The message to show at a field: after leaving it, or at once when the backend sent it. */
    messageFor: (field: CustomGoalField): string | undefined => {
      const error = errors[field];
      return error?.type === SERVER_ERROR_TYPE || touchedFields[field] ? error?.message : undefined;
    },
    /** Changing the tab leaves the fields, too, but removes them before they report it. */
    leaveFields: () => {
      for (const field of FIELDS) {
        setValue(field, getValues(field), { shouldTouch: true });
      }
    },
    /** Shows the backend's messages at their fields. `false` when it sent none for them. */
    showFieldErrors: (error: unknown): boolean => {
      const rejected = FIELDS.flatMap((field) => {
        const message = error instanceof ApiError ? error.fieldErrors[field]?.[0] : undefined;
        return message ? [{ field, message }] : [];
      });
      for (const { field, message } of rejected) {
        setError(field, { type: SERVER_ERROR_TYPE, message });
      }
      return rejected.length > 0;
    },
  };
}
