import type { ImageSourcePropType } from "react-native";

import type { ActivityLevel, Sex, WeightGoal } from "../api/types";

/**
 * The choices for the profile's activity level and weight goal, used by onboarding steps 3 and 4
 * (M-08) and later by Edit goal (M-22).
 *
 * Titles and descriptions are the texts of the Figma cards in `610:2522` and `688:1558` [C]. One
 * exception: Figma's "Highly activeely active" is a typo (DS-05), shown as "Highly active"; the
 * backend calls this level `VERY_ACTIVE`.
 *
 * Each option has its Figma illustration: the bitmap inside the card's `Imagen/activity` or
 * `Imagen/calorie target` instance, exported from Figma at 1x into `assets/illustrations`. Its
 * size is the exported bitmap's size (Figma: Sedentary 65.44×51.67, Lightly active 40.74×81.49).
 */
export interface OptionIllustration {
  source: ImageSourcePropType;
  width: number;
  height: number;
}

export interface ProfileOption<TValue extends string> {
  value: TValue;
  title: string;
  description: string;
  illustration: OptionIllustration;
}

/** In Figma's order: Female left, Male right (`551:1608`). */
export const SEX_OPTIONS: readonly { value: Sex; title: string }[] = [
  { value: "FEMALE", title: "Female" },
  { value: "MALE", title: "Male" },
];

export const ACTIVITY_LEVEL_OPTIONS: readonly ProfileOption<ActivityLevel>[] = [
  {
    value: "SEDENTARY",
    title: "Sedentary",
    description: "Mostly sitting, with little to no exercise.",
    illustration: {
      source: require("../../../../assets/illustrations/sedentary.png"),
      width: 66,
      height: 52,
    },
  },
  {
    value: "LIGHTLY_ACTIVE",
    title: "Lightly active",
    description: "Light activity or exercise 1–3 days a week.",
    illustration: {
      source: require("../../../../assets/illustrations/lightly_active.png"),
      width: 41,
      height: 82,
    },
  },
  {
    value: "MODERATELY_ACTIVE",
    title: "Moderately active",
    description: "Moderate exercise or physical activity 3–5 days a week.",
    illustration: {
      source: require("../../../../assets/illustrations/moderately_active.png"),
      width: 52,
      height: 82,
    },
  },
  {
    value: "VERY_ACTIVE",
    title: "Highly active",
    description: "Intense exercise or physical activity 6–7 days a week.",
    illustration: {
      source: require("../../../../assets/illustrations/highly_active.png"),
      width: 57,
      height: 80,
    },
  },
];

export const WEIGHT_GOAL_OPTIONS: readonly ProfileOption<WeightGoal>[] = [
  {
    value: "LOSE_WEIGHT",
    title: "Lose Weight",
    description: "Reduce your weight with a moderate calorie deficit.",
    illustration: {
      source: require("../../../../assets/illustrations/lose_weight.png"),
      width: 28,
      height: 80,
    },
  },
  {
    value: "MAINTAIN_WEIGHT",
    title: "Maintain Weight",
    description: "Maintain your weight with your daily calorie goal.",
    illustration: {
      source: require("../../../../assets/illustrations/maintain_weight.png"),
      width: 50,
      height: 80,
    },
  },
  {
    value: "GAIN_WEIGHT",
    title: "Gain Weight",
    description: "Increase your weight by consuming additional calories.",
    illustration: {
      source: require("../../../../assets/illustrations/gain_weight.png"),
      width: 52,
      height: 80,
    },
  },
];

/** The text shown for a stored value, e.g. "Highly active" for `VERY_ACTIVE`. */
export function getOptionTitle<TValue extends string>(
  options: readonly { value: TValue; title: string }[],
  value: TValue,
): string {
  return options.find((option) => option.value === value)?.title ?? value;
}
