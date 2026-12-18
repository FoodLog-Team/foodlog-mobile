import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Image, View } from "react-native";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";

// Figma's bitmap, exported at 3x (693×690) for a 231×230 slot, so it stays sharp on dense screens.
const PLATE = require("../../../../assets/illustrations/plate_on_set_up_or_skip_screen.png");
const PLATE_WIDTH = 231;
const PLATE_HEIGHT = 230;

/**
 * The onboarding entry right after registration (M-10), Figma `1536:7155` ("Set up or skip"):
 * logo, title, one line of explanation, "Set Goal", a text-only "Skip" and the plate picture.
 * Texts are Figma's [C]. Vertical gaps were read from the rendered frame and are approximate [I].
 *
 * - "Set Goal" opens step 1; the steps save everything at the end (M-09).
 * - "Skip" sends no request: it only ends onboarding, and the route guard opens Scan Food.
 * - No back arrow, unlike Figma: there's no earlier screen to return to after registration, and
 *   Android Back leaves the app as on Welcome. The arrow's purpose is an open designer question.
 */
export function OnboardingOfferScreen() {
  const router = useRouter();
  const { finishOnboarding } = useAuth();
  // A ref, not only state: a second tap can arrive before the re-render disables the button.
  const skipping = useRef(false);
  const [busy, setBusy] = useState(false);

  const skip = async () => {
    if (skipping.current) {
      return;
    }
    skipping.current = true;
    setBusy(true);
    // The guard swaps this screen for the app, which unmounts it; this never throws.
    await finishOnboarding();
  };

  return (
    <FormScreenLayout title="Your Profile Is Ready!">
      <AppText className="text-center">
        Set your daily calorie goal now or skip this step and do it later.
      </AppText>
      <View className="mt-2 gap-4">
        <Button label="Set Goal" onPress={() => router.push("/basics")} disabled={busy} />
        <Button label="Skip" variant="ghost" onPress={() => void skip()} loading={busy} />
      </View>
      <Image
        source={PLATE}
        style={{ width: PLATE_WIDTH, height: PLATE_HEIGHT }}
        className="mt-8 self-center"
        resizeMode="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
        testID="offer-illustration"
      />
    </FormScreenLayout>
  );
}
