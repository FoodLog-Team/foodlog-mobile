import type { ReactNode } from "react";
import { View } from "react-native";

import { AppText } from "./app-text";

interface InfoRowProps {
  label: string;
  /** Text, or a control such as a spinner while the value loads. */
  value: ReactNode;
}

/**
 * Label left, value right, from the Figma Profile cards (`992:2362`): at least 24 tall, H4 label
 * and body value, both Gray 60 [C]. Long values and large text wrap instead of overflowing.
 */
export function InfoRow({ label, value }: InfoRowProps) {
  const isText = typeof value === "string";

  return (
    <View accessible={isText} className="min-h-[24px] flex-row items-center justify-between gap-4">
      <AppText variant="h4" tone="contentSecondary" className="shrink">
        {label}
      </AppText>
      {isText ? (
        <AppText tone="contentSecondary" className="shrink text-right">
          {value}
        </AppText>
      ) : (
        value
      )}
    </View>
  );
}
