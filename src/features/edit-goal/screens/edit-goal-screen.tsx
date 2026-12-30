import { Redirect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { NutritionTarget } from "@/features/nutrition-goals/api/types";
import { useNutritionTargetQuery } from "@/features/nutrition-goals/hooks/use-nutrition-target";
import type { NutritionProfile } from "@/features/profile/api/types";
import { useNutritionProfileQuery } from "@/features/profile/hooks/use-nutrition-profile";
import { getErrorMessage } from "@/shared/api/errors";
import { useConfirmLeave } from "@/shared/hooks/use-confirm-leave";
import { AppHeader } from "@/shared/ui/app-header";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { ErrorView } from "@/shared/ui/error-view";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";
import { LoadingView } from "@/shared/ui/loading-view";

import { CalorieSummary } from "../components/calorie-summary";
import { CustomGoalFields } from "../components/custom-goal-fields";
import { GoalTabs } from "../components/goal-tabs";
import { PersonalizedGoalFields } from "../components/personalized-goal-fields";
import { useEditGoal } from "../hooks/use-edit-goal";

const SLOW_SAVE_MS = 10_000;
const SAVED_CAPTION = "Your daily calorie target";

/**
 * Edit goal (M-22), opened with the pencil on "Your goal". A default profile goes back to Profile,
 * which offers Set Goal: saving one of its values would mark all of them as personal.
 */
export function EditGoalScreen() {
  const router = useRouter();
  const profileQuery = useNutritionProfileQuery();
  const targetQuery = useNutritionTargetQuery();
  const profile = profileQuery.data;
  const target = targetQuery.data;

  if (profile?.isDefault) {
    return <Redirect href="/profile" />;
  }
  if (!profile || !target) {
    const missing = [profileQuery, targetQuery].filter((query) => !query.data);
    return (
      <SafeAreaView className="flex-1 bg-background px-screen pt-4" edges={["top", "bottom"]}>
        <AppHeader variant="back" onBackPress={() => router.back()} />
        {missing.some((query) => query.isPending) ? (
          <LoadingView />
        ) : (
          <ErrorView
            message={getErrorMessage(missing[0]?.error)}
            onRetry={() => missing.forEach((query) => void query.refetch())}
          />
        )}
      </SafeAreaView>
    );
  }
  return <EditGoalForm profile={profile} target={target} />;
}

/**
 * Figma `2039:5715` (Personalized) and `2066:5887` (Custom), measured in their PNG exports of
 * 2026-12-30 [C]. They have no title. Error, saving and leave states, the question about the other
 * tab and all captions but "Your daily calorie target" aren't designed [U]; the texts are approved.
 */
function EditGoalForm({ profile, target }: { profile: NutritionProfile; target: NutritionTarget }) {
  const router = useRouter();
  const {
    tab,
    changeTab,
    personalized,
    setPersonalized,
    custom,
    isShownGoalSaved,
    canSave,
    hasUnsavedChanges,
    hasOtherDraft,
    save,
    busy,
    errorMessage,
  } = useEditGoal(profile, target);
  const allowLeaving = useConfirmLeave({ hasUnsavedChanges, busy });
  const takesLong = useTakesLong(busy);

  const saveAndClose = async () => {
    if (await save()) {
      allowLeaving();
      router.dismissTo("/profile");
    }
  };

  const onSave = () => {
    if (!hasOtherDraft) {
      void saveAndClose();
      return;
    }
    const otherTab = tab === "custom" ? "Personalized" : "Custom";
    Alert.alert("Save this goal only?", `Your changes on the ${otherTab} tab won't be saved.`, [
      { text: "Keep editing", style: "cancel" },
      { text: "Save", onPress: () => void saveAndClose() },
    ]);
  };

  return (
    <FormScreenLayout
      showLogo={false}
      onBackPress={() => router.back()}
      footer={
        // Figma has 16 above Save when the content fills the screen; the layout's own gap is 32.
        <View className="-mt-4 gap-2">
          {errorMessage ? (
            <AppText
              variant="small"
              tone="danger"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {errorMessage}
            </AppText>
          ) : null}
          {takesLong ? (
            <AppText variant="small" tone="contentSecondary" accessibilityLiveRegion="polite">
              Still saving. This is taking longer than usual.
            </AppText>
          ) : null}
          <Button label="Save change" disabled={!canSave} loading={busy} onPress={onSave} />
        </View>
      }
    >
      {/* No edits while saving: they wouldn't be part of the running request. */}
      <View className="gap-6" pointerEvents={busy ? "none" : "auto"}>
        {tab === "custom" ? (
          <CalorieSummary
            kcal={custom.kcal}
            caption={
              custom.isOutOfRange
                ? "Your total must be between 800 and 8,000 kcal."
                : isShownGoalSaved
                  ? SAVED_CAPTION
                  : "Calculated total. Save to make it your target."
            }
            isError={custom.isOutOfRange}
          />
        ) : (
          <CalorieSummary
            kcal={target.kcal}
            caption={
              isShownGoalSaved ? SAVED_CAPTION : "Current saved target. Save to recalculate."
            }
          />
        )}
        <GoalTabs value={tab} onChange={changeTab} />
        {tab === "custom" ? (
          <CustomGoalFields control={custom.control} messageFor={custom.messageFor} />
        ) : (
          <PersonalizedGoalFields value={personalized} onChange={setPersonalized} />
        )}
      </View>
    </FormScreenLayout>
  );
}

/** `true` once a save has been running for 10 seconds. It only explains the wait. */
function useTakesLong(busy: boolean): boolean {
  const [takesLong, setTakesLong] = useState(false);
  useEffect(() => {
    if (!busy) {
      return;
    }
    const timer = setTimeout(() => setTakesLong(true), SLOW_SAVE_MS);
    return () => {
      clearTimeout(timer);
      setTakesLong(false);
    };
  }, [busy]);
  return takesLong;
}
