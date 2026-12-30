import { Controller } from "react-hook-form";
import { View } from "react-native";

import { OptionIllustrationSlot } from "@/features/profile/components/option-illustration";
import type { ProfileOption } from "@/features/profile/lib/options";
import { AppText } from "@/shared/ui/app-text";
import { SelectableCard } from "@/shared/ui/selectable-card";

import { useOnboardingForm } from "./onboarding-form-provider";

interface OptionCardsProps<TValue extends string> {
  /** The form field the choice is stored in. */
  name: "activityLevel" | "weightGoal";
  options: readonly ProfileOption<TValue>[];
  /** Read by screen readers for the whole group, e.g. the step title. */
  accessibilityLabel: string;
  /** The backend's message for this choice after a failed save (M-09), shown under the cards. */
  error?: string;
}

/**
 * One full-width selectable card per option, 16 apart (Figma `610:2522`, `688:1558`). Exactly one
 * can be selected; screen readers hear a radio group of radio buttons. Each card shows the Figma
 * illustration on the left, then the title and description.
 */
export function OptionCards<TValue extends string>({
  name,
  options,
  accessibilityLabel,
  error,
}: OptionCardsProps<TValue>) {
  const { control } = useOnboardingForm();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <View className="gap-2">
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={accessibilityLabel}
            className="gap-4"
          >
            {options.map((option) => (
              <SelectableCard
                key={option.value}
                title={option.title}
                description={option.description}
                media={<OptionIllustrationSlot illustration={option.illustration} />}
                mediaPosition="start"
                selected={field.value === option.value}
                onPress={() => field.onChange(option.value)}
              />
            ))}
          </View>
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
