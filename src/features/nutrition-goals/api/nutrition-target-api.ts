import { apiRequest } from "@/shared/api/client";

import type {
  CustomNutritionTargetRequest,
  NutritionTarget,
  NutritionTargetCalculationRequest,
} from "./types";

/** The backend requires both values, but supports only one of each. */
const CALCULATION: NutritionTargetCalculationRequest = {
  formulaType: "MIFFLIN_ST_JEOR",
  calculationType: "BASIC",
};

/**
 * GET /nutrition-target: the saved target (always exists after registration). `timeoutMs` replaces
 * the client's default timeout.
 */
export function getNutritionTarget(
  signal?: AbortSignal,
  timeoutMs?: number,
): Promise<NutritionTarget> {
  return apiRequest<NutritionTarget>("/nutrition-target", { signal, timeoutMs });
}

/**
 * POST /nutrition-target/recommendations: calculates the target from the saved profile, switches
 * to RECOMMENDED and returns the new target. A result outside 800–8000 kcal currently fails with
 * a 500 (BE-03).
 */
export function calculateRecommendedTarget(): Promise<NutritionTarget> {
  return apiRequest<NutritionTarget>("/nutrition-target/recommendations", {
    method: "POST",
    body: CALCULATION,
  });
}

/**
 * PUT /nutrition-target/custom: saves the user's own macros, switches to CUSTOM and returns the
 * new target with the calories the backend calculated. 400 with `fieldErrors` for values out of
 * range. Calories outside 800–8000 currently fail with a 500 (BE-03).
 */
export function saveCustomTarget(target: CustomNutritionTargetRequest): Promise<NutritionTarget> {
  return apiRequest<NutritionTarget>("/nutrition-target/custom", { method: "PUT", body: target });
}
