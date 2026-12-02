import { useRouter } from "expo-router";

import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";

import { AuthScreenLayout } from "../components/auth-screen-layout";

/** Figma "Welcome". The "Skip" (guest mode) action is out of the MVP. */
export function WelcomeScreen() {
  const router = useRouter();

  return (
    <AuthScreenLayout>
      <AppText className="text-center">
        Hi! Would you like to log in to your account and set your goal?
      </AppText>
      <Button label="Get started" onPress={() => router.push("/email")} />
    </AuthScreenLayout>
  );
}
