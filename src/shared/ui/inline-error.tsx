import { View } from "react-native";

import { AppText } from "./app-text";
import { Button } from "./button";

interface InlineErrorProps {
  message: string;
  onRetry: () => void;
  /** The retry is running: shows the button's spinner and ignores taps. */
  retrying?: boolean;
}

/**
 * A failed part of a screen, with a retry, while the rest keeps working. For a whole screen use
 * `ErrorView`. Not designed in Figma [U]: built from kit components.
 */
export function InlineError({ message, onRetry, retrying = false }: InlineErrorProps) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-2">
      <AppText
        variant="small"
        tone="contentSecondary"
        accessibilityLiveRegion="polite"
        className="shrink"
      >
        {message}
      </AppText>
      <Button
        label="Try again"
        variant="ghost"
        fullWidth={false}
        loading={retrying}
        onPress={onRetry}
      />
    </View>
  );
}
