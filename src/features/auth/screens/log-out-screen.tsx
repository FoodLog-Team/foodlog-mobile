import { useRouter } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppHeader } from "@/shared/ui/app-header";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";

import { useLogoutMutation } from "../hooks/use-auth-mutations";

/**
 * Figma "Log out?" confirmation, opened from Profile. Logging out always ends the local
 * session, even when the request fails, so there is no error state.
 */
export function LogOutScreen() {
  const router = useRouter();
  const logoutMutation = useLogoutMutation();

  return (
    <SafeAreaView className="flex-1 bg-background px-screen pt-4" edges={["top", "bottom"]}>
      <AppHeader variant="back" onBackPress={() => router.back()} />
      <AppText variant="h2" accessibilityRole="header" className="mt-6 text-center">
        Log out?
      </AppText>
      <View className="mt-6 gap-3">
        <AppText variant="bodySecondary">Are you sure you want to log out of your account?</AppText>
        <AppText variant="bodySecondary">
          You can log back in anytime to access your account.
        </AppText>
      </View>
      <View className="mt-6 gap-3">
        <Button label="Cancel" onPress={() => router.back()} disabled={logoutMutation.isPending} />
        <Button
          label="Log out"
          variant="danger"
          // When the session ends, the router guard opens the Welcome screen.
          onPress={() => logoutMutation.mutate()}
          loading={logoutMutation.isPending}
        />
      </View>
    </SafeAreaView>
  );
}
