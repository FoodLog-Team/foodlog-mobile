import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import {
  calculateRecommendedTarget,
  getNutritionTarget,
  saveCustomTarget,
} from "../api/nutrition-target-api";
import type { CustomNutritionTargetRequest, NutritionTarget } from "../api/types";

export function useNutritionTargetQuery() {
  return useQuery({
    queryKey: NUTRITION_TARGET_QUERY_KEY,
    queryFn: ({ signal }) => getNutritionTarget(signal),
  });
}

/**
 * Puts a saved target in the cache. A GET that is still running may have read the old target, so
 * it is cancelled first; otherwise its late answer would replace the new one.
 */
async function cacheSavedTarget(queryClient: QueryClient, target: NutritionTarget) {
  await queryClient.cancelQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
  queryClient.setQueryData(NUTRITION_TARGET_QUERY_KEY, target);
}

/**
 * Calculates the target from the saved profile and switches to RECOMMENDED, for example to leave
 * CUSTOM mode. Never retried (see the QueryClient defaults).
 */
export function useCalculateRecommendedTargetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => calculateRecommendedTarget(),
    onSuccess: (target) => cacheSavedTarget(queryClient, target),
  });
}

/** Saves the user's own macros and switches to CUSTOM. Never retried. */
export function useSaveCustomTargetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target: CustomNutritionTargetRequest) => saveCustomTarget(target),
    onSuccess: (target) => cacheSavedTarget(queryClient, target),
  });
}
