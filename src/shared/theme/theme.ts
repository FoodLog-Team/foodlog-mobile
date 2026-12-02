import { vars } from "nativewind";

import { themes } from "./tokens";

/**
 * Runtime theme. The app ships a light theme only (Figma has no dark palette).
 *
 * To add dark mode later: add `themes.dark` in tokens.js, pick the theme from
 * `useColorScheme()` in `useThemeName`, and set `userInterfaceStyle` back to
 * "automatic" in app.json. Components don't change, because they only use semantic
 * classes and `useThemeColors()`.
 */

export type ThemeName = keyof typeof themes;
export type ThemeColors = (typeof themes)[ThemeName];
export type ThemeColorName = keyof ThemeColors;

/** The active theme. Light only for now. */
export function useThemeName(): ThemeName {
  return "light";
}

/** Raw color values for code that can't use classes: status bar, icons, spinners, SVG. */
export function useThemeColors(): ThemeColors {
  return themes[useThemeName()];
}

/** `#RRGGBB` → `"R G B"`, the format the Tailwind colors in tailwind.config.js expect. */
export function hexToRgbChannels(hex: string): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    throw new Error(`Expected a #RRGGBB color, got "${hex}"`);
  }
  const [, red, green, blue] = match;
  return [red, green, blue].map((channel) => parseInt(channel ?? "0", 16)).join(" ");
}

function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** CSS variables for one theme, e.g. `{ "--color-background": "240 237 229" }`. */
export function createThemeVariables(colors: ThemeColors): Record<string, string> {
  return Object.fromEntries(
    Object.entries(colors).map(([name, hex]) => [
      `--color-${toKebabCase(name)}`,
      hexToRgbChannels(hex),
    ]),
  );
}

/** NativeWind style objects that set each theme's CSS variables on a parent view. */
export const themeStyles: Record<ThemeName, ReturnType<typeof vars>> = {
  light: vars(createThemeVariables(themes.light)),
};
