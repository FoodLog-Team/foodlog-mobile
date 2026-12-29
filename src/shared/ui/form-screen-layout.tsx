import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppHeader } from "./app-header";
import { AppText } from "./app-text";
import { Logo } from "./logo";
import { PageIndicator } from "./page-indicator";

export interface FormScreenProgress {
  /** Zero-based index of the current step. */
  index: number;
  /** Number of steps. */
  count: number;
}

interface FormScreenLayoutProps {
  /** Shows the back arrow. The Welcome screen has none. */
  onBackPress?: () => void;
  /** Step indicator under the back arrow (onboarding steps). */
  progress?: FormScreenProgress;
  /** Edit screens have no logo: the title follows 24 below the back arrow (Figma `1036:2950`). */
  showLogo?: boolean;
  title?: string;
  children: ReactNode;
  /**
   * Pinned to the bottom when the content is shorter than the screen, e.g. Continue on onboarding
   * steps 3 and 4 (Figma y=784 of 844, 16 above the bottom edge, so 16 above the safe area here).
   * When the content is taller (small screens, large text), it scrolls below the content.
   */
  footer?: ReactNode;
}

/**
 * The shared frame of the Figma auth and onboarding screens: optional back arrow, optional step
 * indicator, centered logo and title, then the form. Vertical spacing is measured from the Figma
 * frames [I]. Logo at y=108 in both. With a step indicator (onboarding, `551:1608`, `589:2203`)
 * the indicator sits at y=68, the title 48 below the logo's top and the fields 24 below the title;
 * the auth screens keep their own measured gaps (44 and 28). Without the logo both gaps are 24.
 */
export function FormScreenLayout({
  onBackPress,
  progress,
  showLogo = true,
  title,
  children,
  footer,
}: FormScreenLayoutProps) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView
        contentContainerClassName={`grow px-screen pt-4 ${footer ? "pb-4" : "pb-8"}`}
        keyboardShouldPersistTaps="handled"
      >
        {onBackPress ? (
          <AppHeader variant="back" onBackPress={onBackPress} />
        ) : (
          // Keeps the logo at the same height as on the screens with a back arrow.
          <View className="h-control" />
        )}
        {progress ? (
          <>
            <PageIndicator
              count={progress.count}
              index={progress.index}
              className="mt-2 self-center"
            />
            <Logo className="mt-8 self-center" />
          </>
        ) : showLogo ? (
          <Logo className="mt-12 self-center" />
        ) : null}
        {title ? (
          <AppText
            variant="h2"
            accessibilityRole="header"
            className={`${progress ? "mt-12" : showLogo ? "mt-11" : "mt-6"} text-center`}
          >
            {title}
          </AppText>
        ) : null}
        <View className={`${progress || !showLogo ? "mt-6" : "mt-7"} gap-4`}>{children}</View>
        {footer ? <View className="mt-auto pt-8">{footer}</View> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
