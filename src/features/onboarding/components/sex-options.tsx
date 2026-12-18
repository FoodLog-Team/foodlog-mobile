import { Controller } from "react-hook-form";
import { View } from "react-native";

import type { Sex } from "@/features/profile/api/types";
import { AppText } from "@/shared/ui/app-text";
import { SelectableCard } from "@/shared/ui/selectable-card";

import { useOnboardingForm } from "./onboarding-form-provider";

/** In Figma's order: Female left, Male right. */
const OPTIONS: readonly { value: Sex; label: string }[] = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
];

/**
 * Figma "Sex Field" in `551:1608`: the label "What is your sex?", 10 above two 48-tall cards
 * 16 apart [C]. Exactly one can be selected; screen readers hear a radio group.
 */
export function SexOptions({ error }: { error?: string }) {
  const { control } = useOnboardingForm();

  return (
    <Controller
      control={control}
      name="sex"
      render={({ field }) => (
        <View className="gap-2.5">
          <AppText variant="body" tone="contentBody" nativeID="sex-label">
            What is your sex?
          </AppText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabelledBy="sex-label"
            className="flex-row gap-4"
          >
            {OPTIONS.map((option) => (
              <SelectableCard
                key={option.value}
                title={option.label}
                size="compact"
                selected={field.value === option.value}
                onPress={() => field.onChange(option.value)}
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
      )}
    />
  );
}
