import { useRouter } from "expo-router";
import { Image, View } from "react-native";

import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { FormScreenLayout } from "@/shared/ui/form-screen-layout";

// Figma's bitmap, exported at 3x (837×690) for a 279×230 slot, so it stays sharp on dense screens.
const PLATE = require("../../../../assets/illustrations/plate_on_welcome_screen.png");
const PLATE_WIDTH = 279;
const PLATE_HEIGHT = 230;

/**
 * Figma "Welcome" (`1536:7206`, M-04): logo, the greeting in the H3 style 48 below the logo,
 * "Get started" 32 below it, and the plate picture 48 below the button. The gaps were read from
 * the rendered frame and are approximate [I]. The layout scrolls, so small screens and large
 * system text don't overlap. The "Skip" (guest mode) action is out of the MVP.
 */
export function WelcomeScreen() {
  const router = useRouter();

  return (
    <FormScreenLayout>
      {/* The layout already leaves 28 below the logo; 20 more make Figma's 48. */}
      <AppText variant="h3" accessibilityRole="header" className="mt-5 text-center">
        Hi! Would you like to log in to your account and set your goal?
      </AppText>
      {/* 16 from the layout's gap plus 16: 32 between the text and the button. */}
      <View className="mt-4">
        <Button label="Get started" onPress={() => router.push("/email")} />
      </View>
      <Image
        source={PLATE}
        style={{ width: PLATE_WIDTH, height: PLATE_HEIGHT }}
        className="mt-8 self-center"
        resizeMode="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
        testID="welcome-illustration"
      />
    </FormScreenLayout>
  );
}
