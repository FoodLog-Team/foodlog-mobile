import type { ReactNode } from "react";
import { View } from "react-native";

import { AppText } from "@/shared/ui/app-text";

/**
 * Card of the Figma Profile screen (`992:2402`, `992:2403`): 12 padding, a 44-tall title row, 16
 * to the rows, which are 8 apart [C]. The pencil in the title row comes with the edit screens
 * (M-25, M-22).
 */
export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-4 rounded-control bg-card p-3">
      <View className="min-h-control justify-center">
        <AppText variant="h4" accessibilityRole="header">
          {title}
        </AppText>
      </View>
      <View className="gap-2">{children}</View>
    </View>
  );
}
