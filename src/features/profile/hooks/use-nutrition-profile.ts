import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import { getNutritionProfile, updateNutritionProfile } from "../api/profile-api";
import type {
  NutritionProfile,
  NutritionProfileAnswers,
  UpdateNutritionProfileRequest,
} from "../api/types";
import { isProfileSaved } from "../lib/save-result";

export const nutritionProfileKeys = {
  all: ["nutrition-profile"] as const,
};

/** The user is waiting on a spinner, so the check gives up earlier than a normal request. */
const SAVE_CHECK_TIMEOUT_MS = 10_000;

export function useNutritionProfileQuery() {
  return useQuery({
    queryKey: nutritionProfileKeys.all,
    queryFn: ({ signal }) => getNutritionProfile(signal),
  });
}

/**
 * Puts a saved profile in the cache and refetches the target, because in RECOMMENDED mode the
 * backend recalculates it. GETs that are still running may have read the old data, so they are
 * cancelled first; otherwise a late answer would replace the new one. The refetch isn't awaited:
 * a slow target request must not keep the user on the saving screen.
 */
async function cacheSavedProfile(queryClient: QueryClient, profile: NutritionProfile) {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: nutritionProfileKeys.all }),
    queryClient.cancelQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY }),
  ]);
  queryClient.setQueryData(nutritionProfileKeys.all, profile);
  void queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
}

/**
 * Updates the profile with only the given fields and caches the answer. Never retried (see the
 * QueryClient defaults).
 */
export function useUpdateNutritionProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: UpdateNutritionProfileRequest) => updateNutritionProfile(changes),
    onSuccess: (profile) => cacheSavedProfile(queryClient, profile),
  });
}

/**
 * For a save whose result is uncertain (`isSaveUncertain`): loads the profile once and resolves
 * `true` when the backend has exactly the sent answers. Resolves `false` when it doesn't or when
 * the check fails too; saving the same answers again is safe.
 */
export function useCheckProfileSaved() {
  const queryClient = useQueryClient();
  return useCallback(
    async (sent: NutritionProfileAnswers): Promise<boolean> => {
      // A GET from before the save would be reused otherwise.
      await queryClient.cancelQueries({ queryKey: nutritionProfileKeys.all });
      try {
        const profile = await queryClient.query({
          queryKey: nutritionProfileKeys.all,
          queryFn: ({ signal }) => getNutritionProfile(signal, SAVE_CHECK_TIMEOUT_MS),
          staleTime: 0,
          retry: false,
        });
        if (profile.isDefault || !isProfileSaved(sent, profile)) {
          return false;
        }
        await cacheSavedProfile(queryClient, profile);
        return true;
      } catch {
        return false;
      }
    },
    [queryClient],
  );
}
