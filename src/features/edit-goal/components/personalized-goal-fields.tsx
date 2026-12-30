import { View } from "react-native";

import type { ActivityLevel, WeightGoal } from "@/features/profile/api/types";
import { OptionIllustrationSlot } from "@/features/profile/components/option-illustration";
import {
  ACTIVITY_LEVEL_OPTIONS,
  getOptionTitle,
  WEIGHT_GOAL_OPTIONS,
} from "@/features/profile/lib/options";
import { AppText } from "@/shared/ui/app-text";
import { Icon, type IconName } from "@/shared/ui/icon";
import { SelectableCard } from "@/shared/ui/selectable-card";

export interface PersonalizedGoal {
  activityLevel: ActivityLevel;
  weightGoal: WeightGoal;
}

/** In this screen's Figma order, which differs from onboarding. */
const WEIGHT_GOAL_TILES: readonly { value: WeightGoal; icon: IconName }[] = [
  { value: "MAINTAIN_WEIGHT", icon: "gym" },
  { value: "LOSE_WEIGHT", icon: "stat-down" },
  { value: "GAIN_WEIGHT", icon: "stat-up" },
];

interface PersonalizedGoalFieldsProps {
  value: PersonalizedGoal;
  onChange: (value: PersonalizedGoal) => void;
}

/**
 * The Personalized goal, Figma `2039:5715` (PNG export of 2026-12-30) [C]: the selected activity
 * level is an open card, the others are closed rows, 8 apart; the weight goals are tiles, two per
 * row. Figma repeats the heading "Activity level" above the goals by mistake; the app says "Goal",
 * as on Profile (approved with the M-22 plan).
 */
export function PersonalizedGoalFields({ value, onChange }: PersonalizedGoalFieldsProps) {
  return (
    <View className="gap-6">
      <View className="gap-2">
        <AppText variant="h4" accessibilityRole="header">
          Activity level
        </AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Activity level" className="gap-2">
          {ACTIVITY_LEVEL_OPTIONS.map((option) => {
            const selected = option.value === value.activityLevel;
            const select = () => onChange({ ...value, activityLevel: option.value });
            return selected ? (
              <SelectableCard
                key={option.value}
                title={option.title}
                description={option.description}
                media={<OptionIllustrationSlot illustration={option.illustration} />}
                mediaPosition="start"
                selected
                onPress={select}
              />
            ) : (
              <SelectableCard
                key={option.value}
                title={option.title}
                size="row"
                selected={false}
                onPress={select}
              />
            );
          })}
        </View>
      </View>
      <View className="gap-2">
        <AppText variant="h4" accessibilityRole="header">
          Goal
        </AppText>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Goal"
          className="flex-row flex-wrap justify-between gap-y-2"
        >
          {WEIGHT_GOAL_TILES.map(({ value: weightGoal, icon }) => (
            <SelectableCard
              key={weightGoal}
              title={getOptionTitle(WEIGHT_GOAL_OPTIONS, weightGoal)}
              media={<Icon name={icon} />}
              size="tile"
              selected={weightGoal === value.weightGoal}
              onPress={() => onChange({ ...value, weightGoal })}
              className="w-[47.5%]"
            />
          ))}
        </View>
      </View>
    </View>
  );
}
