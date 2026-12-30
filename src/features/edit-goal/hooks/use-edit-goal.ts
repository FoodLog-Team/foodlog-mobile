import { useRef, useState } from "react";

import type { NutritionTarget } from "@/features/nutrition-goals/api/types";
import {
  useCalculateRecommendedTargetMutation,
  useCheckTargetSaved,
} from "@/features/nutrition-goals/hooks/use-nutrition-target";
import type { NutritionProfile } from "@/features/profile/api/types";
import {
  useCheckProfileSaved,
  useUpdateNutritionProfileMutation,
} from "@/features/profile/hooks/use-nutrition-profile";
import { isSaveUncertain } from "@/features/profile/lib/save-result";
import { getErrorMessage } from "@/shared/api/errors";

import type { PersonalizedGoal } from "../components/personalized-goal-fields";

export const NOT_RECALCULATED_MESSAGE =
  "Your activity level and goal are saved, but your calories couldn't be recalculated. Try again.";

type SaveResult = { saved: true } | { saved: false; uncertain: boolean; error: unknown };

/**
 * Sends one save and never repeats it. The backend commits before it answers, so after an
 * uncertain failure (e.g. a timeout) `check` asks once whether the save is there anyway.
 */
async function sendOnce(
  request: () => Promise<unknown>,
  check: () => Promise<boolean>,
): Promise<SaveResult> {
  try {
    await request();
    return { saved: true };
  } catch (error) {
    const uncertain = isSaveUncertain(error);
    return uncertain && (await check()) ? { saved: true } : { saved: false, uncertain, error };
  }
}

/** The fields of `after` that differ from `before`. A field missing in `before` counts as changed. */
function getChanges(
  before: Partial<PersonalizedGoal>,
  after: PersonalizedGoal,
): Partial<PersonalizedGoal> {
  return {
    ...(before.activityLevel !== after.activityLevel && { activityLevel: after.activityLevel }),
    ...(before.weightGoal !== after.weightGoal && { weightGoal: after.weightGoal }),
  };
}

/**
 * State and saving of Edit goal (M-22), so far for the Personalized goal.
 *
 * `known` is the profile as it was when the screen opened. A refetch changes neither the choice nor
 * this comparison, so a value another device changed meanwhile is never written back.
 *
 * Saving sends `PATCH /nutrition-profile` with the changed fields. While the target is
 * RECOMMENDED, the backend recalculates it in the same transaction. While it is CUSTOM, it doesn't,
 * so `POST /nutrition-target/recommendations` follows. In this order a failure in between leaves
 * the custom goal complete.
 *
 * When neither the answer nor the check confirms a save, nobody knows what the backend has. Those
 * values then count as unsaved until a save succeeds, so the user can always save again.
 */
export function useEditGoal(profile: NutritionProfile, target: NutritionTarget) {
  const [known, setKnown] = useState<Partial<PersonalizedGoal>>(() => ({
    activityLevel: profile.activityLevel,
    weightGoal: profile.weightGoal,
  }));
  const [personalized, setPersonalized] = useState<PersonalizedGoal>(() => ({
    activityLevel: profile.activityLevel,
    weightGoal: profile.weightGoal,
  }));
  /** A recalculation was sent, but nobody knows whether it was saved. */
  const [recalculationUnknown, setRecalculationUnknown] = useState(false);
  const { mutateAsync: updateProfile } = useUpdateNutritionProfileMutation();
  const checkProfileSaved = useCheckProfileSaved();
  const { mutateAsync: recalculate } = useCalculateRecommendedTargetMutation();
  const checkTargetSaved = useCheckTargetSaved();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const changes = getChanges(known, personalized);
  const hasChanges = Object.keys(changes).length > 0;
  // The latest known mode, not the one at opening: another device may have set a custom goal.
  const needsRecalculation = recalculationUnknown || target.targetMode !== "RECOMMENDED";
  const canSave = hasChanges || needsRecalculation;

  const fail = (message: string) => {
    setErrorMessage(message);
    busyRef.current = false;
    setBusy(false);
    return false;
  };

  /** Resolves `true` when everything is saved. Only the user starts it again. */
  const save = async (): Promise<boolean> => {
    // The ref ignores a second tap before the re-render. It covers both requests.
    if (!canSave || busyRef.current) {
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    setErrorMessage(undefined);

    if (hasChanges) {
      const result = await sendOnce(
        () => updateProfile(changes),
        () => checkProfileSaved(changes),
      );
      if (!result.saved) {
        if (result.uncertain) {
          setKnown((current) => ({
            activityLevel: "activityLevel" in changes ? undefined : current.activityLevel,
            weightGoal: "weightGoal" in changes ? undefined : current.weightGoal,
          }));
        }
        return fail(getErrorMessage(result.error));
      }
      // Saved: a retry after a failed recalculation sends only the recalculation.
      setKnown((current) => ({ ...current, ...changes }));
    }

    if (needsRecalculation) {
      const result = await sendOnce(
        () => recalculate(),
        () => checkTargetSaved((saved) => saved.targetMode === "RECOMMENDED"),
      );
      if (!result.saved) {
        if (result.uncertain) {
          setRecalculationUnknown(true);
        }
        return fail(hasChanges ? NOT_RECALCULATED_MESSAGE : getErrorMessage(result.error));
      }
    }
    return true;
  };

  return {
    personalized,
    setPersonalized,
    canSave,
    /** What the user entered, or a save nobody could confirm. Not: a custom goal is active. */
    hasUnsavedChanges: hasChanges || recalculationUnknown,
    save,
    /** A save is running. Stays `true` after a success, because the screen closes. */
    busy,
    errorMessage,
  };
}
