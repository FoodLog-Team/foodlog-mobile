import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";

import { useThemeColors, type ThemeColorName } from "@/shared/theme/theme";

import { AppText } from "./app-text";
import { Icon, type IconName } from "./icon";

/**
 * Figma Button 394:1440: Primary, Secondary (outline) and "Gost" (text) [C].
 * `danger` (red outline) appears on the Profile and Diary screens but is not a kit
 * variant yet [C screens].
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface VariantStyle {
  /** Container classes in the default state. */
  container: string;
  /** Overlay classes while pressed; empty when the kit shows no fill change. */
  pressedOverlay: string;
  /** Container classes when disabled. */
  disabled: string;
  text: ThemeColorName;
  textPressed: ThemeColorName;
  textDisabled: ThemeColorName;
}

const variantStyles: Record<ButtonVariant, VariantStyle> = {
  primary: {
    container: "bg-primary",
    pressedOverlay: "bg-primary-pressed",
    // Figma Button 394:1440 Disabled: #77A6AC fill with #CDD5D5 text [C].
    disabled: "bg-primary-disabled",
    text: "onPrimary",
    textPressed: "onPrimary",
    textDisabled: "onPrimaryDisabled",
  },
  secondary: {
    // Figma kit instance on Profile, 992:2344: #F5F4EB fill, #868D8D outline, #2F3232 text [C].
    container: "border border-line bg-card",
    pressedOverlay: "bg-selected",
    disabled: "border border-line",
    text: "contentBody",
    textPressed: "content",
    textDisabled: "contentMuted",
  },
  ghost: {
    container: "",
    pressedOverlay: "",
    disabled: "",
    text: "primary",
    textPressed: "primaryPressed",
    textDisabled: "primaryDisabled",
  },
  // No pressed or disabled design for danger yet [U]: reuses the secondary ones.
  danger: {
    container: "border border-danger",
    pressedOverlay: "bg-selected",
    disabled: "border border-line",
    text: "danger",
    textPressed: "danger",
    textDisabled: "contentMuted",
  },
};

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: ButtonVariant;
  leadingIcon?: IconName;
  /** Shows a spinner and blocks presses while a request runs. Not designed in Figma [U]. */
  loading?: boolean;
  /** Stretch to the parent's width, like the pinned 343px CTAs. Defaults to `true`. */
  fullWidth?: boolean;
  /** Layout classes for the container (e.g. `flex-1`, `mt-4`). */
  className?: string;
}

export function Button({
  label,
  variant = "primary",
  leadingIcon,
  loading = false,
  fullWidth = true,
  disabled,
  className,
  accessibilityState,
  ...props
}: ButtonProps) {
  const colors = useThemeColors();
  const style = variantStyles[variant];
  const isDisabled = Boolean(disabled) || loading;
  // While loading, keep the enabled look so the button doesn't flash to the disabled style.
  const looksDisabled = Boolean(disabled) && !loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ ...accessibilityState, disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={[
        "min-h-control flex-row items-center justify-center gap-2 overflow-hidden rounded-control px-4",
        fullWidth ? "w-full" : "self-start",
        looksDisabled ? style.disabled : style.container,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {({ pressed }) => {
        const showPressed = pressed && !isDisabled;
        const textColor = looksDisabled
          ? style.textDisabled
          : showPressed
            ? style.textPressed
            : style.text;

        return (
          <>
            {showPressed && style.pressedOverlay ? (
              <View
                pointerEvents="none"
                className={`absolute inset-0 ${style.pressedOverlay}`}
                testID="button-pressed-overlay"
              />
            ) : null}
            {loading ? (
              <ActivityIndicator size="small" color={colors[textColor]} testID="button-spinner" />
            ) : leadingIcon ? (
              <Icon name={leadingIcon} color={colors[textColor]} />
            ) : null}
            <AppText variant="button" tone={textColor} className="text-center">
              {label}
            </AppText>
          </>
        );
      }}
    </Pressable>
  );
}
