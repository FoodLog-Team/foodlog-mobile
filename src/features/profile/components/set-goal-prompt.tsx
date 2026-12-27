import { useRouter } from "expo-router";
import { Image, View } from "react-native";

import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";

// Figma's bitmap (`1834:5920`), exported at 3x (741×513) for a 247×171 slot.
const ILLUSTRATION = require("../../../../assets/illustrations/profile_without_goal.png");
const ILLUSTRATION_WIDTH = 247;
const ILLUSTRATION_HEIGHT = 171;

/**
 * Replaces the Profile cards while the profile is still the default from registration, Figma
 * `1832:5909`: title, one line of explanation, "Set Goal" and the picture; 8, 8 and 24 apart.
 * Texts, sizes and gaps are from the frame's layout data of 2026-12-14 [C]; the text colors
 * aren't confirmed yet [U].
 *
 * "Set Goal" opens the onboarding steps inside the app (`(app)/set-goal`).
 */
export function SetGoalPrompt() {
  const router = useRouter();

  return (
    <View className="items-center">
      <AppText variant="h3" accessibilityRole="header" className="text-center">
        Set your personal calorie goal
      </AppText>
      <AppText tone="contentBody" className="mt-2 text-center">
        Your default calorie goal is applied. Set a personal goal tailored to your needs.
      </AppText>
      <Button
        label="Set Goal"
        variant="ghost"
        className="mt-2"
        onPress={() => router.push("/set-goal/basics")}
      />
      <Image
        source={ILLUSTRATION}
        style={{ width: ILLUSTRATION_WIDTH, height: ILLUSTRATION_HEIGHT }}
        className="mt-6"
        resizeMode="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
        testID="set-goal-illustration"
      />
    </View>
  );
}
