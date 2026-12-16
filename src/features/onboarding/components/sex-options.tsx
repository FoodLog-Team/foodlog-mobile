import { Controller } from "react-hook-form";
import { View } from "react-native";

import type { Sex } from "@/features/profile/api/types";
import { AppText } from "@/shared/ui/app-text";
import { SelectableCard } from "@/shared/ui/selectable-card";

import { useOnboardingForm } from "./onboarding-form-provider";

const OPTIONS: readonly { value: Sex; label: string }[] = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
];

/**
 * Figma "Sex Field" in `551:1608`: a label and two selectable cards side by side (the frame's
 * history replaced two buttons with cards). Exactly one can be selected; screen readers hear a
 * radio group. Label text isn't confirmed in Figma [U].
 */
export function SexOptions() {
  const { control } = useOnboardingForm();

  return (
    <Controller
      control={control}
      name="sex"
      render={({ field }) => (
        <View className="gap-1">
          <AppText variant="body" nativeID="sex-label">
            Select your sex
          </AppText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabelledBy="sex-label"
            className="flex-row gap-3"
          >
            {OPTIONS.map((option) => (
              <SelectableCard
                key={option.value}
                title={option.label}
                size="small"
                selected={field.value === option.value}
                onPress={() => field.onChange(option.value)}
                className="flex-1"
              />
            ))}
          </View>
        </View>
      )}
    />
  );
}
