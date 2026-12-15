/**
 * Nutrition profile request and response types, from foodlog-backend `dto/nutrition/profile/**`
 * (UserNutritionProfileResponseDto, UpdateUserNutritionProfileRequestDto) and the enums
 * `Sex`, `ActivityLevel`, `WeightGoal` (backend `a8f75c5`).
 *
 * Registration creates a default profile, so every signed-in user has one. Its existence says
 * nothing about whether the user entered the values (see docs/IMPLEMENTATION-PLAN.md,
 * "Onboarding approach").
 */

export const SEX_VALUES = ["MALE", "FEMALE"] as const;
export type Sex = (typeof SEX_VALUES)[number];

export const ACTIVITY_LEVEL_VALUES = [
  "SEDENTARY",
  "LIGHTLY_ACTIVE",
  "MODERATELY_ACTIVE",
  "VERY_ACTIVE",
] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVEL_VALUES)[number];

export const WEIGHT_GOAL_VALUES = ["LOSE_WEIGHT", "MAINTAIN_WEIGHT", "GAIN_WEIGHT"] as const;
export type WeightGoal = (typeof WEIGHT_GOAL_VALUES)[number];

/** `GET /nutrition-profile` and the `PATCH` response. */
export interface NutritionProfile {
  userId: number;
  /** `YYYY-MM-DD`, a calendar date without a time zone. */
  dateOfBirth: string;
  /** Whole centimeters, 120–230. */
  height: number;
  /** Kilograms, 30–300, stored with 2 decimals. */
  weight: number;
  sex: Sex;
  activityLevel: ActivityLevel;
  weightGoal: WeightGoal;
}

/**
 * `PATCH /nutrition-profile`: every field is optional and omitted fields keep their values.
 * In RECOMMENDED target mode the backend recalculates the nutrition target after an update.
 */
export type UpdateNutritionProfileRequest = Partial<Omit<NutritionProfile, "userId">>;
