import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import {
  calculateRecommendedTarget,
  getNutritionTarget,
  saveCustomTarget,
} from "../api/nutrition-target-api";
import type { CustomNutritionTargetRequest, NutritionTarget } from "../api/types";

/** The user is waiting on a spinner: the same limit as the check of a profile save. */
const SAVE_CHECK_TIMEOUT_MS = 10_000;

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

/**
 * For a target save whose result is uncertain (e.g. a timeout): loads the target once and resolves
 * whether `isSaved` accepts it. Resolves `false` when the check fails too. That isn't proof that
 * nothing was saved: the first request may still be running on the backend.
 */
export function useCheckTargetSaved() {
  const queryClient = useQueryClient();
  return useCallback(
    async (isSaved: (target: NutritionTarget) => boolean): Promise<boolean> => {
      // A GET from before the save would be reused otherwise.
      await queryClient.cancelQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
      try {
        const target = await queryClient.query({
          queryKey: NUTRITION_TARGET_QUERY_KEY,
          queryFn: ({ signal }) => getNutritionTarget(signal, SAVE_CHECK_TIMEOUT_MS),
          staleTime: 0,
          retry: false,
        });
        return isSaved(target);
      } catch {
        return false;
      }
    },
    [queryClient],
  );
}
