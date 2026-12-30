import { customTargetFormSchema, getCustomKcal, isKcalAllowed } from "../validation";

const VALID = { protein: "150", fats: "80", carbs: "250" };
const PROTEIN = "Protein must be between 1 and 500 g.";
const FAT = "Fat must be between 1 and 500 g.";
const CARBS = "Carbs must be between 1 and 1,000 g.";

function messages(input: Partial<typeof VALID>) {
  const result = customTargetFormSchema.safeParse({ ...VALID, ...input });
  return result.error?.issues.map(({ path, message }) => [path[0], message]) ?? [];
}

describe("custom target fields", () => {
  it("turns the typed text into whole grams", () => {
    expect(customTargetFormSchema.parse(VALID)).toEqual({ protein: 150, fats: 80, carbs: 250 });
  });

  it("ignores leading zeros and spaces around the number", () => {
    expect(customTargetFormSchema.parse({ protein: "0100", fats: " 80 ", carbs: "1" })).toEqual({
      protein: 100,
      fats: 80,
      carbs: 1,
    });
  });

  it.each([
    ["protein", 500, PROTEIN],
    ["fats", 500, FAT],
    ["carbs", 1000, CARBS],
  ] as const)("accepts %s from 1 to %i", (field, max, message) => {
    expect(messages({ [field]: "1" })).toEqual([]);
    expect(messages({ [field]: String(max) })).toEqual([]);
    expect(messages({ [field]: "0" })).toEqual([[field, message]]);
    expect(messages({ [field]: String(max + 1) })).toEqual([[field, message]]);
  });

  it.each(["", "  ", "abc", "100.5", "100,5", "100.0", "-5", "+5", "1e2", "1 0"])(
    "rejects %j instead of rounding or guessing",
    (text) => {
      expect(messages({ protein: text })).toEqual([["protein", PROTEIN]]);
    },
  );

  it("reports every wrong field", () => {
    expect(messages({ protein: "", fats: "501", carbs: "x" })).toEqual([
      ["protein", PROTEIN],
      ["fats", FAT],
      ["carbs", CARBS],
    ]);
  });
});

describe("calories of a custom target", () => {
  it("uses the backend's formula: 4 per gram of protein and carbs, 9 per gram of fat", () => {
    expect(getCustomKcal({ protein: 150, fats: 80, carbs: 250 })).toBe(2320);
    expect(getCustomKcal({ protein: 1, fats: 0, carbs: 0 })).toBe(4);
    expect(getCustomKcal({ protein: 0, fats: 1, carbs: 0 })).toBe(9);
    expect(getCustomKcal({ protein: 0, fats: 0, carbs: 1 })).toBe(4);
  });

  it.each([
    [799, false],
    [800, true],
    [8000, true],
    [8001, false],
  ])("allows %i kcal: %s", (kcal, allowed) => {
    expect(isKcalAllowed(kcal)).toBe(allowed);
  });
});
