const { themes, fontFamily, typography, radius, layout } = require("./src/shared/theme/tokens");

const toKebabCase = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const px = (value) => `${value}px`;

// Semantic colors read CSS variables that the root layout sets from the active theme
// (src/shared/theme/theme.ts), e.g. `bg-background`, `text-content-secondary`,
// `border-line`. `<alpha-value>` keeps opacity modifiers such as `bg-primary/50` working.
const colors = Object.fromEntries(
  Object.keys(themes.light).map((name) => {
    const key = toKebabCase(name);
    return [key, `rgb(var(--color-${key}) / <alpha-value>)`];
  }),
);

// `font-fredoka-bold`, `font-jakarta-medium`, ...
const fontFamilies = Object.fromEntries(
  Object.entries(fontFamily).map(([name, family]) => [toKebabCase(name), [family]]),
);

// `text-h1`, `text-body-secondary`, ... Size and line height only; the family comes
// from the matching `font-*` class (see src/shared/ui/app-text.tsx).
const fontSizes = Object.fromEntries(
  Object.entries(typography).map(([name, style]) => [
    toKebabCase(name),
    [px(style.fontSize), { lineHeight: px(style.lineHeight) }],
  ]),
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors,
      fontFamily: fontFamilies,
      fontSize: {
        ...fontSizes,
        // Body size without a line height, for iOS inputs (see src/shared/ui/text-field.tsx).
        "body-input": px(typography.body.fontSize),
      },
      borderRadius: {
        control: px(radius.control),
        media: px(radius.media),
      },
      spacing: {
        screen: px(layout.screen),
        control: px(layout.control),
        icon: px(layout.icon),
        input: px(layout.input),
      },
    },
  },
  plugins: [],
};
