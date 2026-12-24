import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { NUTRITION_TARGET_QUERY_KEY } from "@/shared/api/query-keys";

import { getNutritionProfile, updateNutritionProfile } from "../api/profile-api";
import type { UpdateNutritionProfileRequest } from "../api/types";

export const nutritionProfileKeys = {
  all: ["nutrition-profile"] as const,
};

export function useNutritionProfileQuery() {
  return useQuery({
    queryKey: nutritionProfileKeys.all,
    queryFn: ({ signal }) => getNutritionProfile(signal),
  });
}

/**
 * Updates the profile with only the given fields. On success the response replaces the cached
 * profile, and the target is refetched, because in RECOMMENDED mode the backend recalculates it.
 * Never retried (see the QueryClient defaults).
 */
export function useUpdateNutritionProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: UpdateNutritionProfileRequest) => updateNutritionProfile(changes),
    onSuccess: async (profile) => {
      queryClient.setQueryData(nutritionProfileKeys.all, profile);
      await queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_QUERY_KEY });
    },
  });
}
