import { Redirect, usePreventRemove, useRouter } from "expo-router";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getErrorMessage } from "@/shared/api/errors";
import { AppHeader } from "@/shared/ui/app-header";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { ErrorView } from "@/shared/ui/error-view";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";
import { LoadingView } from "@/shared/ui/loading-view";
import { TextField } from "@/shared/ui/text-field";

import type { NutritionProfile } from "../api/types";
import { BirthDateInput } from "../components/birth-date-input";
import { SexOptions } from "../components/sex-options";
import { useNutritionProfileQuery } from "../hooks/use-nutrition-profile";
import { usePersonalInfoForm } from "../hooks/use-personal-info-form";

/**
 * "Personal information" (M-25), opened with the pencil on Profile. Usually the profile is cached
 * and the form shows at once. A default profile goes back to Profile, which offers Set Goal: its
 * values aren't the user's own, and saving one of them would mark all as personal.
 */
export function EditPersonalInfoScreen() {
  const router = useRouter();
  const { data: profile, error, isPending, refetch } = useNutritionProfileQuery();

  if (!profile) {
    return (
      <SafeAreaView className="flex-1 bg-background px-screen pt-4" edges={["top", "bottom"]}>
        <AppHeader variant="back" onBackPress={() => router.back()} />
        {isPending ? (
          <LoadingView />
        ) : (
          <ErrorView message={getErrorMessage(error)} onRetry={() => void refetch()} />
        )}
      </SafeAreaView>
    );
  }
  if (profile.isDefault) {
    return <Redirect href="/profile" />;
  }
  return <PersonalInfoForm profile={profile} />;
}

/**
 * Figma `1030:2825` (nothing changed) and `1036:2950` (changed): title, birth date, sex, weight,
 * height, and "Save change" pinned to the bottom; 24 between date and sex, else 16 [C]. Error,
 * saving and leave states aren't designed [U]: they follow onboarding, and the texts of the leave
 * dialog are approved by the team.
 */
function PersonalInfoForm({ profile }: { profile: NutritionProfile }) {
  const router = useRouter();
  const { control, messageFor, hasUnsavedChanges, canSave, save, busy, errorMessage } =
    usePersonalInfoForm(profile);
  const [leaving, setLeaving] = useState(false);

  // Covers every way out: header arrow, Android Back, iOS swipe and navigation from code. The
  // route guards are exempt, so a session that ends opens Welcome without asking.
  const allowLeaving = usePreventRemove(!leaving && (busy || hasUnsavedChanges), ({ repeat }) => {
    if (busy) {
      return;
    }
    Alert.alert("Discard changes?", "Your changes haven't been saved.", [
      { text: "Keep editing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]);
  });

  const onSave = async () => {
    if (await save()) {
      setLeaving(true);
      allowLeaving();
      router.dismissTo("/profile");
    }
  };

  return (
    <FormScreenLayout
      showLogo={false}
      title="Personal information"
      onBackPress={() => router.back()}
      footer={
        <View className="gap-2">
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
          <Button
            label="Save change"
            disabled={!canSave}
            loading={busy}
            onPress={() => void onSave()}
          />
        </View>
      }
    >
      {/* No edits while saving: they wouldn't be part of the running request. */}
      <View className="gap-4" pointerEvents={busy ? "none" : "auto"}>
        <View className="gap-6">
          <Controller
            control={control}
            name="dateOfBirth"
            render={({ field }) => (
              <BirthDateInput
                label="Date of birth"
                labelVariant="h4"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={messageFor("dateOfBirth")}
              />
            )}
          />
          <Controller
            control={control}
            name="sex"
            render={({ field }) => (
              <SexOptions
                label="Sex"
                labelVariant="h4"
                size="control"
                value={field.value}
                onChange={field.onChange}
                error={messageFor("sex")}
              />
            )}
          />
        </View>
        <Controller
          control={control}
          name="weight"
          render={({ field }) => (
            <TextField
              label="Weight"
              labelVariant="h4"
              suffix="kg"
              keyboardType="decimal-pad"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={messageFor("weight")}
            />
          )}
        />
        <Controller
          control={control}
          name="height"
          render={({ field }) => (
            <TextField
              label="Height"
              labelVariant="h4"
              suffix="cm"
              keyboardType="number-pad"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={messageFor("height")}
            />
          )}
        />
      </View>
    </FormScreenLayout>
  );
}
