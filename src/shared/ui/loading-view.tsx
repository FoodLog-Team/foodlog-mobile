import { ActivityIndicator, View } from "react-native";

import { useThemeColors } from "@/shared/theme/theme";

import { AppText } from "./app-text";

/**
 * Full-screen loading state, e.g. while a meal photo is analysed. Not designed in Figma
 * yet [U]: a platform spinner in the primary color.
 */
export function LoadingView({ message }: { message?: string }) {
  const colors = useThemeColors();

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message ?? "Loading"}
      className="flex-1 items-center justify-center gap-3 bg-background px-screen"
    >
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? (
        <AppText tone="contentSecondary" className="text-center">
          {message}
        </AppText>
      ) : null}
    </View>
  );
}
