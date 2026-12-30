import { useRef, useState } from "react";
import { Keyboard } from "react-native";

import type { NutritionTarget } from "@/features/nutrition-goals/api/types";
import {
  useCalculateRecommendedTargetMutation,
  useCheckTargetSaved,
  useSaveCustomTargetMutation,
} from "@/features/nutrition-goals/hooks/use-nutrition-target";
import type { NutritionProfile } from "@/features/profile/api/types";
import {
  useCheckProfileSaved,
  useUpdateNutritionProfileMutation,
} from "@/features/profile/hooks/use-nutrition-profile";
import { isSaveUncertain } from "@/features/profile/lib/save-result";
import { getErrorMessage } from "@/shared/api/errors";

import type { GoalTab } from "../components/goal-tabs";
import type { PersonalizedGoal } from "../components/personalized-goal-fields";
import { hasSameGrams, useCustomGoalForm } from "./use-custom-goal-form";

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
 * State and saving of Edit goal (M-22). Both tabs keep what the user entered while the screen is
 * open, but the backend stores one goal, so a save covers only the shown tab.
 *
 * `known` is the profile as it was when the screen opened. A refetch changes neither the choice nor
 * this comparison, so a value another device changed meanwhile is never written back.
 *
 * Custom sends `PUT /nutrition-target/custom`, which doesn't touch the profile. Personalized sends
 * `PATCH /nutrition-profile` with the changed fields. While the target is RECOMMENDED, the backend
 * recalculates it in the same transaction. While it is CUSTOM, it doesn't, so
 * `POST /nutrition-target/recommendations` follows. In this order a failure in between leaves the
 * custom goal complete.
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
  const [tab, setTab] = useState<GoalTab>(
    target.targetMode === "CUSTOM" ? "custom" : "personalized",
  );
  const custom = useCustomGoalForm(target);
  /** A target was sent, but nobody knows whether it was saved: either goal may be active. */
  const [targetUnknown, setTargetUnknown] = useState(false);
  const { mutateAsync: updateProfile } = useUpdateNutritionProfileMutation();
  const checkProfileSaved = useCheckProfileSaved();
  const { mutateAsync: recalculate } = useCalculateRecommendedTargetMutation();
  const { mutateAsync: saveCustomTarget } = useSaveCustomTargetMutation();
  const checkTargetSaved = useCheckTargetSaved();
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ tab: GoalTab; message: string }>();

  const changes = getChanges(known, personalized);
  const hasChanges = Object.keys(changes).length > 0;
  // The latest known mode, not the one at opening: another device may have set a custom goal.
  const needsRecalculation = targetUnknown || target.targetMode !== "RECOMMENDED";
  const isShownGoalSaved =
    tab === "custom"
      ? !custom.hasDraft && !targetUnknown && target.targetMode === "CUSTOM"
      : !hasChanges && !needsRecalculation;
  const canSave = !isShownGoalSaved && (tab === "personalized" || custom.isValid);

  const fail = (message?: string) => {
    setFailure(message ? { tab, message } : undefined);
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
    setFailure(undefined);
    Keyboard.dismiss();
    return tab === "custom" ? saveCustom() : savePersonalized();
  };

  const saveCustom = async (): Promise<boolean> => {
    const { grams } = custom;
    if (!grams) {
      return fail();
    }
    const result = await sendOnce(
      () => saveCustomTarget(grams),
      () =>
        checkTargetSaved((saved) => saved.targetMode === "CUSTOM" && hasSameGrams(saved, grams)),
    );
    if (result.saved) {
      return true;
    }
    if (result.uncertain) {
      setTargetUnknown(true);
    }
    return fail(custom.showFieldErrors(result.error) ? undefined : getErrorMessage(result.error));
  };

  const savePersonalized = async (): Promise<boolean> => {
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
          setTargetUnknown(true);
        }
        return fail(hasChanges ? NOT_RECALCULATED_MESSAGE : getErrorMessage(result.error));
      }
    }
    return true;
  };

  return {
    tab,
    changeTab: (next: GoalTab) => {
      if (tab === "custom") {
        custom.leaveFields();
      }
      setTab(next);
    },
    personalized,
    setPersonalized,
    custom,
    /** The shown tab is the active goal, unchanged. */
    isShownGoalSaved,
    canSave,
    /** What the user entered, or a save nobody could confirm. Not: the other goal is active. */
    hasUnsavedChanges: hasChanges || custom.hasDraft || targetUnknown,
    /** Saving the shown tab would drop what the user entered on the other one. */
    hasOtherDraft: tab === "custom" ? hasChanges : custom.hasDraft,
    save,
    /** A save is running. Stays `true` after a success, because the screen closes. */
    busy,
    /** Why the last save of the shown tab failed. */
    errorMessage: failure?.tab === tab ? failure.message : undefined,
  };
}
