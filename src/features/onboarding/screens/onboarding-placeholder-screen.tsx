import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/features/auth/hooks/use-auth";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/logo";

/**
 * TEMPORARY onboarding entry (M-06), shown right after registration. M-10 replaces it with the
 * Figma "Set up or skip" offer (frame `1536:7155`), which waits for the illustrations (DS-01)
 * and confirmed texts. Like `PlaceholderScreen`, it invents no design content: it only lets a
 * new user continue to the app, which ends onboarding and sends no request.
 */
export function OnboardingPlaceholderScreen() {
  const { finishOnboarding } = useAuth();
  const router = useRouter();
  const [finishing, setFinishing] = useState(false);

  const continueToApp = async () => {
    if (finishing) {
      return;
    }
    setFinishing(true);
    // On success the route guard swaps this screen for the app, which unmounts it.
    await finishOnboarding();
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="grow px-screen pb-8 pt-4">
        <Logo className="mt-12 self-center" />
        <View className="flex-1 items-center justify-center gap-2 py-8">
          <AppText variant="h2" accessibilityRole="header" className="text-center">
            Set up your profile
          </AppText>
          <AppText tone="contentSecondary" className="text-center">
            This screen is built in a later step.
          </AppText>
        </View>
        <View className="gap-3">
          <Button label="Continue to the app" onPress={continueToApp} loading={finishing} />
          {__DEV__ ? (
            // The steps aren't a complete flow yet (M-07 to M-09), so only development builds
            // can start them. M-10 replaces this screen with the designed offer.
            <Button
              label="Start setup (dev)"
              variant="secondary"
              onPress={() => router.push("/basics")}
              disabled={finishing}
            />
          ) : null}
          {__DEV__ ? (
            <Button
              label="Open UI kit (dev)"
              variant="ghost"
              onPress={() => router.push("/ui-kit")}
              disabled={finishing}
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
