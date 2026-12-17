import { ACTIVITY_LEVEL_VALUES, WEIGHT_GOAL_VALUES } from "../../api/types";
import { ACTIVITY_LEVEL_OPTIONS, WEIGHT_GOAL_OPTIONS } from "../options";

describe("profile options", () => {
  it("offer every backend activity level once, in the backend's order", () => {
    expect(ACTIVITY_LEVEL_OPTIONS.map((option) => option.value)).toEqual([
      ...ACTIVITY_LEVEL_VALUES,
    ]);
  });

  it("offer every backend weight goal once, in the backend's order", () => {
    expect(WEIGHT_GOAL_OPTIONS.map((option) => option.value)).toEqual([...WEIGHT_GOAL_VALUES]);
  });

  it('map "Highly active" to VERY_ACTIVE', () => {
    expect(ACTIVITY_LEVEL_OPTIONS.find((option) => option.title === "Highly active")?.value).toBe(
      "VERY_ACTIVE",
    );
  });

  it("give every option its own Figma illustration with a size", () => {
    const options = [...ACTIVITY_LEVEL_OPTIONS, ...WEIGHT_GOAL_OPTIONS];

    for (const { illustration } of options) {
      expect(illustration.source).toBeTruthy();
      expect(illustration.width).toBeGreaterThan(0);
      expect(illustration.height).toBeGreaterThan(0);
    }
    expect(new Set(options.map((option) => option.illustration.source)).size).toBe(options.length);
  });

  it("don't carry Figma's typo or duplicate titles", () => {
    const titles = [...ACTIVITY_LEVEL_OPTIONS, ...WEIGHT_GOAL_OPTIONS].map(
      (option) => option.title,
    );
    expect(titles.some((title) => /activeely/i.test(title))).toBe(false);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
