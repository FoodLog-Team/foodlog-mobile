import { createThemeVariables, hexToRgbChannels } from "../theme";
import { themes } from "../tokens";

describe("theme", () => {
  it("converts hex colors to the RGB channels Tailwind expects", () => {
    expect(hexToRgbChannels("#F0EDE5")).toBe("240 237 229");
    expect(hexToRgbChannels("#004643")).toBe("0 70 67");
  });

  it("rejects colors it can't convert", () => {
    expect(() => hexToRgbChannels("teal")).toThrow();
  });

  it("creates one kebab-case CSS variable per semantic color", () => {
    const variables = createThemeVariables(themes.light);

    expect(variables["--color-background"]).toBe("240 237 229");
    expect(variables["--color-content-secondary"]).toBe("93 96 96");
    expect(Object.keys(variables)).toHaveLength(Object.keys(themes.light).length);
  });
});
