import { apiRequest } from "@/shared/api/client";

import type { NutritionProfile, UpdateNutritionProfileRequest } from "./types";

/**
 * GET /nutrition-profile: the signed-in user's profile (always exists after registration).
 * `timeoutMs` replaces the client's default timeout.
 */
export function getNutritionProfile(
  signal?: AbortSignal,
  timeoutMs?: number,
): Promise<NutritionProfile> {
  return apiRequest<NutritionProfile>("/nutrition-profile", { signal, timeoutMs });
}

/**
 * PATCH /nutrition-profile: sends only the given fields and returns the whole updated profile.
 * 400 with `fieldErrors` for invalid values. The backend checks the 18+ rule against its own
 * date, so it is the source of truth for the age (see `lib/validation.ts`). A recalculated
 * target outside 800–8000 kcal currently fails with a 500 (BE-03).
 */
export function updateNutritionProfile(
  changes: UpdateNutritionProfileRequest,
): Promise<NutritionProfile> {
  return apiRequest<NutritionProfile>("/nutrition-profile", { method: "PATCH", body: changes });
}
