import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppHeader } from "@/shared/ui/app-header";
import { AppText } from "@/shared/ui/app-text";
import { Logo } from "@/shared/ui/logo";

interface AuthScreenLayoutProps {
  /** Shows the back arrow. The Welcome screen has none. */
  onBackPress?: () => void;
  title?: string;
  children: ReactNode;
}

/**
 * The shared frame of the Figma auth screens: optional back arrow, centered logo and title,
 * then the form. Vertical spacing is measured from the Figma frames [I].
 */
export function AuthScreenLayout({ onBackPress, title, children }: AuthScreenLayoutProps) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView
        contentContainerClassName="grow px-screen pb-8 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        {onBackPress ? (
          <AppHeader variant="back" onBackPress={onBackPress} />
        ) : (
          // Keeps the logo at the same height as on the screens with a back arrow.
          <View className="h-control" />
        )}
        <Logo className="mt-12 self-center" />
        {title ? (
          <AppText variant="h2" accessibilityRole="header" className="mt-11 text-center">
            {title}
          </AppText>
        ) : null}
        <View className="mt-7 gap-4">{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}
