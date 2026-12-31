import { useNavigation, useRouter } from "expo-router";
import { DrawerActions } from "expo-router/react-navigation";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { LogOutButton } from "@/features/auth/components/log-out-button";
import { getErrorMessage } from "@/shared/api/errors";
import { AppHeader } from "@/shared/ui/app-header";
import { ErrorView } from "@/shared/ui/error-view";
import { InfoRow } from "@/shared/ui/info-row";
import { LoadingView } from "@/shared/ui/loading-view";

import type { NutritionProfile } from "../api/types";
import { InfoCard } from "../components/info-card";
import { ProfileIdentity } from "../components/profile-identity";
import { SetGoalPrompt } from "../components/set-goal-prompt";
import { useNutritionProfileQuery } from "../hooks/use-nutrition-profile";
import { formatBirthDate, formatHeight, formatWeight } from "../lib/format";
import {
  ACTIVITY_LEVEL_OPTIONS,
  getOptionTitle,
  SEX_OPTIONS,
  WEIGHT_GOAL_OPTIONS,
} from "../lib/options";

interface ProfileScreenProps {
  /** The "Daily calories" row. It belongs to `nutrition-goals`, so the route passes it in. */
  dailyCalories: ReactNode;
}

/**
 * Profile (M-24), in one of two Figma designs:
 * - `992:2312`, the goal and personal information cards, when the user saved their profile;
 * - `1832:5844`, the "Set Goal" prompt, while the profile is still the default (`isDefault`), so
 *   default values are never shown as the user's own.
 *
 * Header, email and Log out are the same in both and also work while the profile loads or fails.
 * Delete Account (M-23) isn't built yet and therefore not shown.
 */
export function ProfileScreen({ dailyCalories }: ProfileScreenProps) {
  const navigation = useNavigation();
  const { data: profile, error, isPending, refetch } = useNutritionProfileQuery();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="grow px-screen pb-8 pt-4">
        <AppHeader
          variant="menu"
          onMenuPress={() => navigation.dispatch(DrawerActions.openDrawer())}
        />
        {/* Loaded, Log out follows the content as in Figma; before that it stays at the bottom. */}
        <View className={`mt-6 gap-6 ${profile ? "" : "grow"}`}>
          <ProfileIdentity />
          {profile ? (
            profile.isDefault ? (
              <SetGoalPrompt />
            ) : (
              <ProfileCards profile={profile} dailyCalories={dailyCalories} />
            )
          ) : isPending ? (
            <LoadingView />
          ) : (
            <ErrorView message={getErrorMessage(error)} onRetry={() => void refetch()} />
          )}
        </View>
        <View className="mt-8">
          <LogOutButton />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileCards({
  profile,
  dailyCalories,
}: ProfileScreenProps & { profile: NutritionProfile }) {
  const router = useRouter();

  return (
    <>
      <InfoCard
        title="Your goal"
        edit={{
          accessibilityLabel: "Change your goal",
          onPress: () => router.push("/edit-goal"),
        }}
      >
        <InfoRow label="Goal" value={getOptionTitle(WEIGHT_GOAL_OPTIONS, profile.weightGoal)} />
        <InfoRow
          label="Activity level"
          value={getOptionTitle(ACTIVITY_LEVEL_OPTIONS, profile.activityLevel)}
        />
        {dailyCalories}
      </InfoCard>
      <InfoCard
        title="Personal information"
        edit={{
          accessibilityLabel: "Edit personal information",
          onPress: () => router.push("/personal-information"),
        }}
      >
        <InfoRow label="Date of birth" value={formatBirthDate(profile.dateOfBirth)} />
        <InfoRow label="Sex" value={getOptionTitle(SEX_OPTIONS, profile.sex)} />
        <InfoRow label="Height" value={formatHeight(profile.height)} />
        <InfoRow label="Weight" value={formatWeight(profile.weight)} />
      </InfoCard>
    </>
  );
}
