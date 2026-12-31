/**
 * FoodLog design tokens: the single source of truth for the design system.
 *
 * Values come from the Foodlog Figma UI kit (page "Ui kit"). Every value is tagged:
 * - [C] confirmed in Figma (frame name and id given),
 * - [I] inferred from Figma screenshots,
 * - [U] unknown or not designed yet: a placeholder that lives here only, so it can be
 *   corrected in one place once the designer confirms it.
 *
 * Consumers:
 * - tailwind.config.js builds NativeWind classes from `themes`, `typography`, `radius`
 *   and `layout` (e.g. `bg-background`, `text-h1`, `rounded-control`, `h-control`).
 * - src/shared/theme/theme.ts turns `themes.light` into CSS variables for NativeWind
 *   and exposes raw values to JS-only consumers (status bar, icons, spinners).
 *
 * Only light mode exists in Figma. Components use semantic color names only, so a dark
 * theme later means adding `themes.dark` here and switching it in theme.ts.
 *
 * CommonJS because tailwind.config.js loads it with require().
 */

/** Figma "Colors" frame 313:1206 [C]. Components never use these directly. */
const primitives = {
  primary100: "#004643",
  primary90: "#2B5D64",
  primary80: "#278590",
  primary70: "#729CA1",
  gray100: "#171717",
  gray80: "#2F3232",
  gray60: "#5D6060",
  gray30: "#868D8D",
  gray10: "#CAD0D0",
  grayBg: "#F0EDE5",
  gray0: "#FFFFFF",
  error: "#D22828",
  success: "#188B52",
  warning: "#F9F92F",
  info: "#1D63AA",
};

/**
 * Colors the Figma components and screens render that are missing from the "Colors" frame.
 * Read from the rendered canvas of the UI kit (Selectable Cards 660:1459, Button 394:1440, Input,
 * Page Indicator) and of the onboarding frames (551:1608, 589:2203, 610:2522, 688:1558) [C].
 * Components never use these directly.
 */
const renderedPrimitives = {
  /** Disabled primary button, selected card outline, active page indicator. */
  primary60: "#77A6AC",
  /** Selected card fill, inactive page indicator, disabled primary button text. */
  gray5: "#CDD5D5",
  /** Selectable card fill. */
  grayCard: "#F5F4EB",
};

/**
 * Semantic color roles. Keys become Tailwind color names in kebab-case
 * (`contentSecondary` → `text-content-secondary`).
 */
const themes = {
  light: {
    /** Screen background, "Gray/BG" [C]. */
    background: primitives.grayBg,
    /** White surface, e.g. the numeric keypad [U: no confirmed card usage]. */
    surface: primitives.gray0,
    /** Main text and icons [I]. */
    content: primitives.gray100,
    /** Field labels, card descriptions and unit suffixes in the onboarding steps [C]. */
    contentBody: primitives.gray80,
    /** Secondary text, labels and helper text [C]. */
    contentSecondary: primitives.gray60,
    /** Placeholders and disabled text [C]. */
    contentMuted: primitives.gray30,
    /** Default 1px outline of selectable cards and secondary buttons [C]. */
    line: primitives.gray30,
    /** 1px outline of an empty or focused input, Figma Input Default and Focus [C]. */
    lineInput: primitives.gray60,
    /** Outline of filled inputs [I]. */
    lineStrong: primitives.gray100,
    /** Divider line [I: looks lighter than outlines in the drawer]. */
    divider: primitives.gray10,
    /** Primary button and brand color [C]. */
    primary: primitives.primary100,
    /** Primary button, pressed [C]. */
    primaryPressed: primitives.primary90,
    /** Primary button, disabled: Figma Button 394:1440 renders #77A6AC, not Primary 70 [C]. */
    primaryDisabled: renderedPrimitives.primary60,
    /** Text and icons on primary or accent fills [C]. */
    onPrimary: primitives.gray0,
    /** Text of a disabled primary button [C]. */
    onPrimaryDisabled: renderedPrimitives.gray5,
    /** Active drawer item, active radio and tab [C]. */
    accent: primitives.primary80,
    /** Text and line of the active underlined tab, Edit goal `2066:5887` [C]. */
    tabActive: primitives.primary90,
    /** Fill of cards and secondary buttons [C]. */
    card: renderedPrimitives.grayCard,
    /** Selected card fill and pressed secondary button fill: the kit renders #CDD5D5 [C]. */
    selected: renderedPrimitives.gray5,
    /** Outline of a selected card [C]. */
    selectedLine: renderedPrimitives.primary60,
    /** Page indicator: current step and the other steps [C]. */
    indicatorActive: renderedPrimitives.primary60,
    indicatorInactive: renderedPrimitives.gray5,
    /** Focused input outline [I]. */
    focus: primitives.info,
    /** Errors and destructive actions [C]. */
    danger: primitives.error,
    /** Defined in Figma, not used in hi-fi screens yet [C]. */
    success: primitives.success,
    warning: primitives.warning,
    info: primitives.info,
  },
};

/**
 * Font family names as registered with expo-font. Android ignores `fontWeight` for
 * custom fonts, so every weight is its own family. src/shared/theme/fonts.ts loads them.
 */
const fontFamily = {
  fredokaBold: "Fredoka_700Bold",
  nunitoSemiBold: "Nunito_600SemiBold",
  jakartaMedium: "PlusJakartaSans_500Medium",
  jakartaSemiBold: "PlusJakartaSans_600SemiBold",
};

/**
 * Figma "Typography" frame 3:17 [C from layer names; rendering not yet compared].
 * Line heights are the Figma percentages converted to px, unrounded. Letter spacing is 0.
 */
const typography = {
  h1: { fontFamily: fontFamily.fredokaBold, fontSize: 32, lineHeight: 39.68 },
  h2: { fontFamily: fontFamily.nunitoSemiBold, fontSize: 28, lineHeight: 34.72 },
  h3: { fontFamily: fontFamily.nunitoSemiBold, fontSize: 20, lineHeight: 24.8 },
  h4: { fontFamily: fontFamily.nunitoSemiBold, fontSize: 18, lineHeight: 22.32 },
  body: { fontFamily: fontFamily.jakartaMedium, fontSize: 16, lineHeight: 22.4 },
  bodySecondary: { fontFamily: fontFamily.jakartaMedium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fontFamily.jakartaMedium, fontSize: 13, lineHeight: 18.2 },
  // Figma sets tab and button to 100% line height (12 and 16). That is smaller than Plus
  // Jakarta Sans' font box (1.26 em: ascender 1.038 + descender 0.222), which crops the
  // text box and clips g, y, p and j on Android. Both use the font box height instead.
  tab: { fontFamily: fontFamily.jakartaSemiBold, fontSize: 12, lineHeight: 15.12 },
  button: { fontFamily: fontFamily.jakartaSemiBold, fontSize: 16, lineHeight: 20.16 },
  /** Logo wordmark. Sizes derived from the Logo component frames (126×40, 88×32) [U]. */
  logo: { fontFamily: fontFamily.fredokaBold, fontSize: 32, lineHeight: 40 },
  logoSmall: { fontFamily: fontFamily.fredokaBold, fontSize: 24, lineHeight: 32 },
};

/** Corner radii in px. Estimated from screenshots [I]; exact values are [U]. */
const radius = {
  control: 8,
  media: 12,
};

/** Layout sizes in px. */
const layout = {
  /** Screen side margin and grid margin, Grid 442:1485 [C]. */
  screen: 16,
  /** Height of buttons and drawer items, and minimum touch target [C]. */
  control: 44,
  /** Height of text inputs, Figma Input and the onboarding fields [C]. */
  input: 48,
  /** Icon size, Icon 442:1498 [C]. */
  icon: 24,
};

module.exports = { primitives, renderedPrimitives, themes, fontFamily, typography, radius, layout };
