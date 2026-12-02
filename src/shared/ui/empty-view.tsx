import { View } from "react-native";

import { AppText } from "./app-text";
import { Button } from "./button";

interface EmptyViewProps {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Empty state, e.g. a day without meals. Only a lo-fi wireframe exists in Figma [U]:
 * built from kit tokens and components.
 */
export function EmptyView({ title, message, actionLabel, onAction }: EmptyViewProps) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-background px-screen">
      <AppText variant="h3" accessibilityRole="header" className="text-center">
        {title}
      </AppText>
      {message ? (
        <AppText tone="contentSecondary" className="text-center">
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} fullWidth={false} className="mt-3" />
      ) : null}
    </View>
  );
}
