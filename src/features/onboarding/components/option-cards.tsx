import { Controller } from "react-hook-form";
import { Image, View } from "react-native";

import type { OptionIllustration, ProfileOption } from "@/features/profile/lib/options";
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
 * Figma's illustration slot (`Imagen/activity`, `Imagen/calorie target`): 62×79 with the bitmap
 * centered and not clipped, so the slightly larger pictures overflow it as in Figma. The same
 * picture in both states. Decorative: the card's label already says what it is.
 */
function OptionIllustrationSlot({ illustration }: { illustration: OptionIllustration }) {
  return (
    <View className="h-[79px] w-[62px] items-center justify-center" testID="option-illustration">
      <Image
        source={illustration.source}
        style={{ width: illustration.width, height: illustration.height }}
        resizeMode="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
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
