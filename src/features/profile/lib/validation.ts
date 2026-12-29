import { z } from "zod";

import {
  ACTIVITY_LEVEL_VALUES,
  SEX_VALUES,
  WEIGHT_GOAL_VALUES,
  type NutritionProfile,
  type NutritionProfileAnswers,
} from "../api/types";

/**
 * Form rules for the nutrition profile, mirroring backend `UpdateUserNutritionProfileRequestDto`
 * (backend `a8f75c5`). They give early feedback only: the backend validates every request again
 * and remains the source of truth, so its `fieldErrors` must still be shown (M-09).
 *
 * Form fields are strings (what the user typed); the schemas output request values.
 * Messages are plain English until the designer provides field errors (DS-04).
 */

export const MIN_AGE_YEARS = 18;
export const HEIGHT_MIN_CM = 120;
export const HEIGHT_MAX_CM = 230;
export const WEIGHT_MIN_KG = 30;
export const WEIGHT_MAX_KG = 300;
/** The backend stores weight as NUMERIC(5,2) and would silently round more decimals. */
export const WEIGHT_MAX_DECIMALS = 2;

/** A calendar date with a 1-based month. Never a `Date`, so no time zone can shift it. */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

/** What the user typed in the three birth date fields. The field order is a UI decision. */
export interface BirthDateParts {
  year: string;
  month: string;
  day: string;
}

export type BirthDateResult = { ok: true; value: string } | { ok: false; message: string };

export const BIRTH_DATE_MESSAGES = {
  required: "Enter your date of birth.",
  invalid: "Enter a valid date.",
  year: "Enter the year with 4 digits.",
  future: "Date of birth can't be in the future.",
  tooYoung: `You must be at least ${MIN_AGE_YEARS} years old.`,
} as const;

/** Today's date on the device, in the device's own time zone. */
export function localToday(now: Date = new Date()): CalendarDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

/** `YYYY-MM-DD`, the format of the backend's `LocalDate`. */
export function formatIsoDate({ year, month, day }: CalendarDate): string {
  const pad = (value: number, length: number) => String(value).padStart(length, "0");
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/**
 * The latest birth date that is 18 or older on `today`. Like Java's `LocalDate.minusYears`, used
 * by the backend: when the same day doesn't exist (29 February in a non-leap year), it becomes
 * the last day of that month (28 February).
 */
export function latestAdultBirthDate(today: CalendarDate): CalendarDate {
  const year = today.year - MIN_AGE_YEARS;
  return { year, month: today.month, day: Math.min(today.day, daysInMonth(year, today.month)) };
}

/**
 * Checks the typed birth date and returns it as `YYYY-MM-DD`.
 *
 * The 18+ check uses the **device's** date (`today`). The backend checks against its **own**
 * date (`Clock.systemDefaultZone()` and the database's `CURRENT_DATE`). Around midnight, and on
 * the user's 18th birthday, the two can differ by a day: the app may accept a date that the
 * backend then rejects with a 400 on `dateOfBirth`. That is expected; show the backend's error.
 */
export function validateBirthDate(parts: BirthDateParts, today: CalendarDate): BirthDateResult {
  const year = parts.year.trim();
  const month = parts.month.trim();
  const day = parts.day.trim();

  if (year === "" || month === "" || day === "") {
    return { ok: false, message: BIRTH_DATE_MESSAGES.required };
  }
  if (!/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) {
    return { ok: false, message: BIRTH_DATE_MESSAGES.invalid };
  }
  if (!/^\d{4}$/.test(year)) {
    return { ok: false, message: BIRTH_DATE_MESSAGES.year };
  }

  const date: CalendarDate = { year: Number(year), month: Number(month), day: Number(day) };
  if (
    date.month < 1 ||
    date.month > 12 ||
    date.day < 1 ||
    date.day > daysInMonth(date.year, date.month)
  ) {
    return { ok: false, message: BIRTH_DATE_MESSAGES.invalid };
  }
  if (compareCalendarDates(date, today) > 0) {
    return { ok: false, message: BIRTH_DATE_MESSAGES.future };
  }
  if (compareCalendarDates(date, latestAdultBirthDate(today)) > 0) {
    return { ok: false, message: BIRTH_DATE_MESSAGES.tooYoung };
  }
  return { ok: true, value: formatIsoDate(date) };
}

/** `getToday` is read at every validation, so a form left open past midnight stays correct. */
export function createBirthDateSchema(getToday: () => CalendarDate = localToday) {
  return z
    .object({ year: z.string(), month: z.string(), day: z.string() })
    .transform((parts, ctx) => {
      const result = validateBirthDate(parts, getToday());
      if (!result.ok) {
        ctx.issues.push({ code: "custom", message: result.message, input: parts });
        return z.NEVER;
      }
      return result.value;
    });
}

export const HEIGHT_MESSAGES = {
  required: "Enter your height.",
  wholeNumber: "Enter your height in whole centimeters.",
  range: `Height must be between ${HEIGHT_MIN_CM} and ${HEIGHT_MAX_CM} cm.`,
} as const;

/** Whole centimeters, 120–230 (backend `@Min(120) @Max(230) Integer`). */
export const heightSchema = z
  .string()
  .trim()
  .transform((text, ctx) => {
    const message =
      text === ""
        ? HEIGHT_MESSAGES.required
        : !/^\d+$/.test(text)
          ? HEIGHT_MESSAGES.wholeNumber
          : Number(text) < HEIGHT_MIN_CM || Number(text) > HEIGHT_MAX_CM
            ? HEIGHT_MESSAGES.range
            : null;
    if (message) {
      ctx.issues.push({ code: "custom", message, input: text });
      return z.NEVER;
    }
    return Number(text);
  });

export const WEIGHT_MESSAGES = {
  required: "Enter your weight.",
  number: "Enter your weight as a number, for example 70.5.",
  decimals: `Use at most ${WEIGHT_MAX_DECIMALS} decimal places.`,
  range: `Weight must be between ${WEIGHT_MIN_KG} and ${WEIGHT_MAX_KG} kg.`,
} as const;

/**
 * Kilograms, 30–300 with at most 2 decimals (backend `@DecimalMin("30.00") @DecimalMax("300.00")`).
 * Accepts a comma as the decimal separator, as many keyboards type one.
 */
export const weightSchema = z
  .string()
  .trim()
  .transform((text, ctx) => {
    const normalized = text.replace(",", ".");
    const fraction = normalized.split(".")[1] ?? "";
    const message =
      normalized === ""
        ? WEIGHT_MESSAGES.required
        : !/^\d+(\.\d+)?$/.test(normalized)
          ? WEIGHT_MESSAGES.number
          : fraction.length > WEIGHT_MAX_DECIMALS
            ? WEIGHT_MESSAGES.decimals
            : Number(normalized) < WEIGHT_MIN_KG || Number(normalized) > WEIGHT_MAX_KG
              ? WEIGHT_MESSAGES.range
              : null;
    if (message) {
      ctx.issues.push({ code: "custom", message, input: text });
      return z.NEVER;
    }
    return Number(normalized);
  });

export const CHOOSE_OPTION_MESSAGE = "Choose an option.";

export const sexSchema = z.enum(SEX_VALUES, { error: CHOOSE_OPTION_MESSAGE });
export const activityLevelSchema = z.enum(ACTIVITY_LEVEL_VALUES, { error: CHOOSE_OPTION_MESSAGE });
export const weightGoalSchema = z.enum(WEIGHT_GOAL_VALUES, { error: CHOOSE_OPTION_MESSAGE });

/** All six answers, as collected by onboarding (M-07 to M-09) and Set Goal (M-24). */
export function createNutritionProfileFormSchema(getToday: () => CalendarDate = localToday) {
  return z.object({
    dateOfBirth: createBirthDateSchema(getToday),
    sex: sexSchema,
    height: heightSchema,
    weight: weightSchema,
    activityLevel: activityLevelSchema,
    weightGoal: weightGoalSchema,
  });
}

export const nutritionProfileFormSchema = createNutritionProfileFormSchema();

export type NutritionProfileFormInput = z.input<typeof nutritionProfileFormSchema>;
export type NutritionProfileFormValues = z.output<typeof nutritionProfileFormSchema>;

/** The validated answers as one `PATCH /nutrition-profile` body with all six fields. */
export function toUpdateRequest(values: NutritionProfileFormValues): NutritionProfileAnswers {
  return {
    dateOfBirth: values.dateOfBirth,
    sex: values.sex,
    height: values.height,
    weight: values.weight,
    activityLevel: values.activityLevel,
    weightGoal: values.weightGoal,
  };
}

/** The four answers of "Personal information" (M-25), with the same rules. */
export const personalInfoFormSchema = nutritionProfileFormSchema.pick({
  dateOfBirth: true,
  sex: true,
  height: true,
  weight: true,
});

/** What the user typed, as text. */
export type PersonalInfoFormInput = z.input<typeof personalInfoFormSchema>;
/** The converted values, in the form the backend sends and accepts. */
export type PersonalInfo = z.output<typeof personalInfoFormSchema>;

export function toPersonalInfo(profile: NutritionProfile): PersonalInfo {
  const { dateOfBirth, sex, height, weight } = profile;
  return { dateOfBirth, sex, height, weight };
}

/** Fills the form. The date is split as text, never through a `Date`, so no time zone shifts it. */
export function toPersonalInfoFormInput(info: PersonalInfo): PersonalInfoFormInput {
  const [year = "", month = "", day = ""] = info.dateOfBirth.split("-");
  return {
    dateOfBirth: { year, month, day },
    sex: info.sex,
    height: String(info.height),
    weight: String(info.weight),
  };
}

/**
 * The fields of `after` that differ from `before`, compared as converted values, so "070.5" isn't a
 * change of 70.5. A field missing in `before` counts as changed. Unchanged fields are absent.
 */
export function getChangedFields(
  before: Partial<PersonalInfo>,
  after: PersonalInfo,
): Partial<PersonalInfo> {
  return {
    ...(before.dateOfBirth !== after.dateOfBirth && { dateOfBirth: after.dateOfBirth }),
    ...(before.sex !== after.sex && { sex: after.sex }),
    ...(before.height !== after.height && { height: after.height }),
    ...(before.weight !== after.weight && { weight: after.weight }),
  };
}
