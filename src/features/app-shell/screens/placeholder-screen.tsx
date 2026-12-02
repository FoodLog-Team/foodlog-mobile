import { useNavigation } from "expo-router";
import { DrawerActions } from "expo-router/react-navigation";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppHeader } from "@/shared/ui/app-header";
import { AppText } from "@/shared/ui/app-text";

/**
 * Temporary content for a drawer destination until its feature is built. It shows the
 * real app shell (header + drawer) with no invented screen content.
 */
export function PlaceholderScreen({ title }: { title: string }) {
  const navigation = useNavigation();

  return (
    <SafeAreaView className="flex-1 bg-background px-screen pt-4" edges={["top"]}>
      <AppHeader
        variant="menu"
        onMenuPress={() => navigation.dispatch(DrawerActions.openDrawer())}
      />
      <View className="flex-1 items-center justify-center gap-2">
        <AppText variant="h2" accessibilityRole="header" className="text-center">
          {title}
        </AppText>
        <AppText tone="contentSecondary" className="text-center">
          This screen is built in a later step.
        </AppText>
      </View>
    </SafeAreaView>
  );
}
