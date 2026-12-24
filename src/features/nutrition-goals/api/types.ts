/**
 * Nutrition target request and response types, from foodlog-backend `dto/nutrition/target/**`
 * (NutritionTargetResponseDto, CustomNutritionTargetRequestDto,
 * NutritionTargetCalculationRequestDto) and the enum `TargetMode` (backend `ab596c5`).
 *
 * Registration creates a recommended target, so every signed-in user has one.
 */

/**
 * `RECOMMENDED`: calculated from the nutrition profile, and again after every profile update.
 * `CUSTOM`: entered by the user; profile updates don't change it.
 */
export type TargetMode = "RECOMMENDED" | "CUSTOM";

/** The answer of all three `/nutrition-target` requests. */
export interface NutritionTarget {
  kcal: number;
  /** Whole grams, like `protein` and `fats`. */
  carbs: number;
  protein: number;
  /** `fats` here, but `fat` in daily totals and meals. */
  fats: number;
  targetMode: TargetMode;
  /** The only formula the backend supports. Kept, but not used, in CUSTOM mode. */
  formulaType: "MIFFLIN_ST_JEOR";
  /** The only calculation the backend supports. Kept, but not used, in CUSTOM mode. */
  calculationType: "BASIC";
}

/** `POST /nutrition-target/recommendations`: both fields are required. */
export type NutritionTargetCalculationRequest = Pick<
  NutritionTarget,
  "formulaType" | "calculationType"
>;

/**
 * `PUT /nutrition-target/custom`: whole grams, all required. Carbs 1–1000, protein and fats
 * 1–500. There is no `kcal`: the backend calculates it.
 */
export type CustomNutritionTargetRequest = Pick<NutritionTarget, "carbs" | "protein" | "fats">;
