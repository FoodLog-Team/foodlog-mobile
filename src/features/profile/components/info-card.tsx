import type { ReactNode } from "react";
import { View } from "react-native";

import { AppText } from "@/shared/ui/app-text";
import { IconButton } from "@/shared/ui/icon-button";

interface InfoCardProps {
  title: string;
  /** The pencil in the title row. Without it there is none. */
  edit?: { accessibilityLabel: string; onPress: () => void };
  children: ReactNode;
}

/**
 * Card of the Figma Profile screen (`992:2402`, `992:2403`): 12 padding, a 44-tall title row with
 * the pencil on the right, 16 to the rows, which are 8 apart [C]. "Your goal" gets its pencil with
 * its edit screen (M-22).
 */
export function InfoCard({ title, edit, children }: InfoCardProps) {
  return (
    <View className="gap-4 rounded-control bg-card p-3">
      <View className="min-h-control flex-row items-center justify-between gap-2">
        <AppText variant="h4" accessibilityRole="header" className="shrink">
          {title}
        </AppText>
        {edit ? <IconButton icon="edit" {...edit} /> : null}
      </View>
      <View className="gap-2">{children}</View>
    </View>
  );
}
