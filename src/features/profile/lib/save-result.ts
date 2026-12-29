import { ApiError } from "@/shared/api/errors";

import type { NutritionProfile, UpdateNutritionProfileRequest } from "../api/types";

/** The backend rejects these before it changes the profile. */
const NOT_SAVED_STATUSES: readonly (number | null)[] = [400, 401, 404];

/**
 * Whether a failed `PATCH /nutrition-profile` may still have saved the profile. The backend
 * commits before it writes the answer, so a network error, a timeout, an unreadable answer and
 * even a 500 don't prove that nothing was saved.
 */
export function isSaveUncertain(error: unknown): boolean {
  return !(
    error instanceof ApiError &&
    error.kind === "http" &&
    NOT_SAVED_STATUSES.includes(error.status)
  );
}

/**
 * Whether the backend's profile holds exactly the values that were sent. Only the sent fields are
 * compared: Edit personal information sends just the changed ones. Both sides are already
 * normalized: the form rules convert the input before sending (a decimal comma, leading zeros),
 * and neither side has more than 2 decimals, so strict equality needs no rounding or tolerance.
 */
export function isProfileSaved(
  sent: UpdateNutritionProfileRequest,
  profile: NutritionProfile,
): boolean {
  // Object.keys returns string[]; `sent` has only request fields.
  const fields = Object.keys(sent) as (keyof UpdateNutritionProfileRequest)[];
  return fields.every((field) => sent[field] === profile[field]);
}
