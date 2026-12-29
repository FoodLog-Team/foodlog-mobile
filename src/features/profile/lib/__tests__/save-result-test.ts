import { ApiError } from "@/shared/api/errors";

import type { NutritionProfile } from "../../api/types";
import { isProfileSaved, isSaveUncertain } from "../save-result";
import { nutritionProfileFormSchema, toUpdateRequest } from "../validation";

describe("isSaveUncertain", () => {
  it.each([400, 401, 404])("trusts a %i: nothing was saved", (status) => {
    expect(isSaveUncertain(new ApiError({ kind: "http", status, message: "" }))).toBe(false);
  });

  it.each([500, 502, 503, 504, 408, 409])("doesn't trust a %i", (status) => {
    expect(isSaveUncertain(new ApiError({ kind: "http", status, message: "" }))).toBe(true);
  });

  it.each(["network", "timeout", "invalid-response"] as const)("doesn't trust %s", (kind) => {
    expect(isSaveUncertain(new ApiError({ kind, message: "" }))).toBe(true);
  });
});

describe("isProfileSaved", () => {
  /** What the app sends for typed text, through the real form rules. */
  function answersFor(typed: { weight?: string; height?: string; day?: string } = {}) {
    return toUpdateRequest(
      nutritionProfileFormSchema.parse({
        dateOfBirth: { year: "1995", month: "3", day: typed.day ?? "9" },
        height: typed.height ?? "176",
        weight: typed.weight ?? "70.5",
        sex: "FEMALE",
        activityLevel: "VERY_ACTIVE",
        weightGoal: "LOSE_WEIGHT",
      }),
    );
  }

  /** The backend's JSON as text, with the two decimals it stores. */
  function profileFromJson(weight = "70.50"): NutritionProfile {
    return JSON.parse(
      `{"userId":7,"dateOfBirth":"1995-03-09","height":176,"weight":${weight},"sex":"FEMALE",` +
        `"activityLevel":"VERY_ACTIVE","weightGoal":"LOSE_WEIGHT","isDefault":false}`,
    ) as NutritionProfile;
  }

  it.each(["70.5", "70,5", "70.50", " 70.5 ", "070.5"])(
    "accepts the weight typed as %j",
    (weight) => {
      expect(isProfileSaved(answersFor({ weight }), profileFromJson())).toBe(true);
    },
  );

  it("accepts leading zeros in the date and the height", () => {
    expect(isProfileSaved(answersFor({ day: "09", height: "0176" }), profileFromJson())).toBe(true);
  });

  it("tells weights apart that differ by the smallest step", () => {
    expect(isProfileSaved(answersFor({ weight: "70.51" }), profileFromJson("70.50"))).toBe(false);
    expect(isProfileSaved(answersFor({ weight: "70.51" }), profileFromJson("70.51"))).toBe(true);
  });

  it.each([
    ["dateOfBirth", { dateOfBirth: "1995-03-10" }],
    ["height", { height: 177 }],
    ["weight", { weight: 71 }],
    ["sex", { sex: "MALE" }],
    ["activityLevel", { activityLevel: "SEDENTARY" }],
    ["weightGoal", { weightGoal: "GAIN_WEIGHT" }],
  ] as const)("notices when only %s differs", (_field, change) => {
    expect(isProfileSaved(answersFor(), { ...profileFromJson(), ...change })).toBe(false);
  });

  it("doesn't accept a profile with a missing field", () => {
    const { height: _height, ...incomplete } = profileFromJson();
    expect(isProfileSaved(answersFor(), incomplete as NutritionProfile)).toBe(false);
  });

  it.each([
    ["dateOfBirth", { dateOfBirth: "1995-03-09" }, { dateOfBirth: "1995-09-03" }],
    ["sex", { sex: "FEMALE" }, { sex: "MALE" }],
    ["weight", { weight: 70.5 }, { weight: 70.51 }],
    ["height", { height: 176 }, { height: 177 }],
  ] as const)("compares only %s when only that was sent", (_field, same, other) => {
    const different: NutritionProfile = {
      userId: 7,
      dateOfBirth: "1980-01-31",
      sex: "MALE",
      weight: 99,
      height: 199,
      activityLevel: "SEDENTARY",
      weightGoal: "GAIN_WEIGHT",
      isDefault: false,
    };
    expect(isProfileSaved(same, { ...different, ...same })).toBe(true);
    expect(isProfileSaved(same, { ...profileFromJson(), ...other })).toBe(false);
  });
});
