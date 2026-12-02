import { View } from "react-native";

import { AppText } from "./app-text";
import { Button } from "./button";

interface ErrorViewProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

/**
 * Full-screen error state with an optional retry action. Not designed in Figma yet [U]:
 * built from kit tokens and components.
 */
export function ErrorView({ title = "Something went wrong", message, onRetry }: ErrorViewProps) {
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-background px-screen">
      <AppText variant="h3" accessibilityRole="header" className="text-center">
        {title}
      </AppText>
      <AppText tone="contentSecondary" className="text-center">
        {message}
      </AppText>
      {onRetry ? (
        <Button label="Try again" onPress={onRetry} fullWidth={false} className="mt-3" />
      ) : null}
    </View>
  );
}
