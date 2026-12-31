import { Text, type TextProps } from "react-native";

import type { ThemeColorName } from "@/shared/theme/theme";

/** Figma text styles (Typography 3:17), plus the logo wordmark. Values live in tokens.js. */
export type TextVariant =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "body"
  | "bodySecondary"
  | "small"
  | "tab"
  | "button"
  | "logo"
  | "logoSmall";

/** Text color: any semantic color from tokens.js. */
export type TextTone = ThemeColorName;

// Full class names (not built from strings) so Tailwind can find them.
const variantClasses: Record<TextVariant, string> = {
  h1: "font-fredoka-bold text-h1",
  h2: "font-nunito-semi-bold text-h2",
  h3: "font-nunito-semi-bold text-h3",
  h4: "font-nunito-semi-bold text-h4",
  body: "font-jakarta-medium text-body",
  bodySecondary: "font-jakarta-medium text-body-secondary",
  small: "font-jakarta-medium text-small",
  tab: "font-jakarta-semi-bold text-tab",
  button: "font-jakarta-semi-bold text-button",
  logo: "font-fredoka-bold text-logo",
  logoSmall: "font-fredoka-bold text-logo-small",
};

const toneClasses: Record<TextTone, string> = {
  background: "text-background",
  surface: "text-surface",
  content: "text-content",
  contentBody: "text-content-body",
  contentSecondary: "text-content-secondary",
  contentMuted: "text-content-muted",
  line: "text-line",
  lineInput: "text-line-input",
  lineStrong: "text-line-strong",
  divider: "text-divider",
  primary: "text-primary",
  primaryPressed: "text-primary-pressed",
  primaryDisabled: "text-primary-disabled",
  onPrimary: "text-on-primary",
  onPrimaryDisabled: "text-on-primary-disabled",
  accent: "text-accent",
  tabActive: "text-tab-active",
  card: "text-card",
  selected: "text-selected",
  selectedLine: "text-selected-line",
  indicatorActive: "text-indicator-active",
  indicatorInactive: "text-indicator-inactive",
  focus: "text-focus",
  danger: "text-danger",
  success: "text-success",
  warning: "text-warning",
  info: "text-info",
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  /** Layout classes only (margins, alignment). Use `variant` and `tone` for type and color. */
  className?: string;
}

/** The only text component screens should use, so every text follows the type scale. */
export function AppText({ variant = "body", tone = "content", className, ...props }: AppTextProps) {
  const classes = [variantClasses[variant], toneClasses[tone], className].filter(Boolean).join(" ");

  return <Text className={classes} {...props} />;
}
