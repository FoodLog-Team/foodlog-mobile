import { View } from "react-native";

import { AppText, type TextVariant } from "@/shared/ui/app-text";
import { SelectableCard } from "@/shared/ui/selectable-card";

import type { Sex } from "../api/types";
import { SEX_OPTIONS } from "../lib/options";

interface SexOptionsProps {
  label: string;
  /** Defaults to `body`, as in onboarding. */
  labelVariant?: TextVariant;
  /** `undefined` until the user chooses one. */
  value: Sex | undefined;
  onChange: (value: Sex) => void;
  error?: string;
  /** `compact` in onboarding, `control` in Personal information. */
  size?: "compact" | "control";
}

/**
 * Figma "Sex Field" in `551:1608`: the label, 10 above two 48-tall cards 16 apart; in `1036:2963`
 * 8 above two 44-tall ones [C]. Exactly one can be selected; screen readers hear a radio group.
 */
export function SexOptions({
  label,
  labelVariant = "body",
  value,
  onChange,
  error,
  size = "compact",
}: SexOptionsProps) {
  return (
    <View className={size === "control" ? "gap-2" : "gap-2.5"}>
      <AppText variant={labelVariant} tone="contentBody" nativeID="sex-label">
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
            size={size}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
            className="flex-1"
          />
        ))}
      </View>
      {/* The backend's message after a failed save. */}
      {error ? (
        <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
