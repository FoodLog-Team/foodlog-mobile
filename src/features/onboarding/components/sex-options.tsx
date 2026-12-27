import { Controller } from "react-hook-form";
import { View } from "react-native";

import { SEX_OPTIONS } from "@/features/profile/lib/options";
import { AppText } from "@/shared/ui/app-text";
import { SelectableCard } from "@/shared/ui/selectable-card";

import { useOnboardingForm } from "./onboarding-form-provider";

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
            {SEX_OPTIONS.map((option) => (
              <SelectableCard
                key={option.value}
                title={option.title}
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
