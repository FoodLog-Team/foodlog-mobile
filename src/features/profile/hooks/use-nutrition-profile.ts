import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getNutritionProfile, updateNutritionProfile } from "../api/profile-api";
import type { UpdateNutritionProfileRequest } from "../api/types";

export const nutritionProfileKeys = {
  all: ["nutrition-profile"] as const,
};

/**
 * The nutrition target's query keys start with this. The `nutrition-goals` feature (M-12) owns
 * those queries, but it depends on `profile`, not the other way around, so the prefix is
 * repeated here instead of imported. Keep the two in sync.
 */
const NUTRITION_TARGET_KEY_PREFIX = ["nutrition-target"] as const;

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
      await queryClient.invalidateQueries({ queryKey: NUTRITION_TARGET_KEY_PREFIX });
    },
  });
}
