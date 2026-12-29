import { View } from "react-native";

import { AppText } from "@/shared/ui/app-text";
import { SelectableCard } from "@/shared/ui/selectable-card";

import type { Sex } from "../api/types";
import { SEX_OPTIONS } from "../lib/options";

interface SexOptionsProps {
  label: string;
  /** `undefined` until the user chooses one. */
  value: Sex | undefined;
  onChange: (value: Sex) => void;
  error?: string;
}

/**
 * Figma "Sex Field" in `551:1608`: the label, 10 above two 48-tall cards 16 apart [C]. Exactly one
 * can be selected; screen readers hear a radio group.
 */
export function SexOptions({ label, value, onChange, error }: SexOptionsProps) {
  return (
    <View className="gap-2.5">
      <AppText variant="body" tone="contentBody" nativeID="sex-label">
        {label}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabelledBy="sex-label"
        className="flex-row gap-4"
      >
        {SEX_OPTIONS.map((option) => (
          <SelectableCard
            key={option.value}
            title={option.title}
            size="compact"
            selected={value === option.value}
            onPress={() => onChange(option.value)}
            className="flex-1"
          />
        ))}
      </View>
      {/* The backend's message after a failed save (M-09). */}
      {error ? (
        <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
