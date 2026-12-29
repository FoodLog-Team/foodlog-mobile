import { useState, type ComponentRef, type Ref } from "react";
import { Platform, TextInput, View, type TextInputProps } from "react-native";

import { useThemeColors, type ThemeColorName } from "@/shared/theme/theme";

import { AppText, type TextVariant } from "./app-text";
import { Icon, type IconName } from "./icon";
import { IconButton } from "./icon-button";

type FieldState = "default" | "focus" | "filled" | "error" | "disabled";

// Figma Input 478:1898: Default, Focus, Filled, Error [C]. The kit renders Default and Focus with
// the same #5D6060 outline (focus shows only the caret) and Filled with #171717. Disabled isn't
// designed [U].
const borderClasses: Record<FieldState, string> = {
  default: "border-line-input",
  focus: "border-line-input",
  filled: "border-line-strong",
  error: "border-danger",
  disabled: "border-line-input opacity-60",
};

const iconColors: Record<FieldState, ThemeColorName> = {
  default: "contentMuted",
  focus: "focus",
  filled: "content",
  error: "danger",
  disabled: "contentMuted",
};

export interface TextFieldProps extends Omit<TextInputProps, "style" | "editable"> {
  label?: string;
  /** Defaults to `body`, as in onboarding. Personal information uses `h4`. */
  labelVariant?: TextVariant;
  /** Hint under the field, e.g. the password rules. Replaced by `error` when set. */
  helperText?: string;
  /** Error message. Its presence switches the field to the error state. */
  error?: string;
  leadingIcon?: IconName;
  /** Ignored for password fields, which show the visibility toggle instead. */
  trailingIcon?: IconName;
  /** Unit shown after the value, e.g. "kg", "cm", "kcal" (used in screens, not a kit variant). */
  suffix?: string;
  disabled?: boolean;
  /** Layout classes for the outer container. */
  className?: string;
  /** The inner TextInput, e.g. to move focus to the next field. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

/**
 * Text input with label, helper or error text, and optional icons or unit suffix.
 * Controlled through `value` / `onChangeText`, so it plugs into React Hook Form later.
 */
export function TextField({
  label,
  labelVariant = "body",
  helperText,
  error,
  leadingIcon,
  trailingIcon,
  suffix,
  disabled = false,
  secureTextEntry,
  className,
  value,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  ref,
  ...inputProps
}: TextFieldProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const isPassword = Boolean(secureTextEntry);
  const state: FieldState = disabled
    ? "disabled"
    : error
      ? "error"
      : focused
        ? "focus"
        : value
          ? "filled"
          : "default";
  const iconColor = colors[iconColors[state]];
  const message = error ?? helperText;
  // No line height on iOS: React Native centers text in its line box for <Text> but not for
  // TextInput, so a line height above the font's own pushes the text down and iOS clips
  // g, y, p, q, j and @ while editing. Android centers it, so it keeps the body style.
  const textSizeClass = Platform.OS === "ios" ? "text-body-input" : "text-body";

  return (
    <View className={["w-full gap-2", className].filter(Boolean).join(" ")}>
      {label ? (
        // Onboarding fields (551:1608, 589:2203): body text in Gray 80, 8 above the field [C].
        <AppText variant={labelVariant} tone="contentBody">
          {label}
        </AppText>
      ) : null}
      {/* 48 tall, text 8 from the left edge (Figma Input and the onboarding fields) [C]. */}
      <View
        className={`min-h-input flex-row items-center gap-2 rounded-control border pl-2 pr-3 ${borderClasses[state]}`}
        testID="text-field-container"
      >
        {leadingIcon ? <Icon name={leadingIcon} color={iconColor} /> : null}
        <TextInput
          ref={ref}
          value={value}
          editable={!disabled}
          secureTextEntry={isPassword && hidden}
          placeholderTextColor={colors.contentMuted}
          selectionColor={colors.focus}
          cursorColor={colors.focus}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={error ?? accessibilityHint}
          accessibilityState={{ disabled }}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          className={`flex-1 py-2 font-jakarta-medium ${textSizeClass} ${
            state === "error" ? "text-danger" : "text-content"
          }`}
          {...inputProps}
        />
        {suffix ? (
          <AppText variant="body" tone="contentBody">
            {suffix}
          </AppText>
        ) : null}
        {isPassword ? (
          <IconButton
            icon={hidden ? "eye-closed" : "eye"}
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            onPress={() => setHidden((current) => !current)}
            disabled={disabled}
            className="-mr-3"
          />
        ) : trailingIcon ? (
          <Icon name={trailingIcon} color={iconColor} />
        ) : null}
      </View>
      {message ? (
        <AppText variant="small" tone={error ? "danger" : "contentSecondary"}>
          {message}
        </AppText>
      ) : null}
    </View>
  );
}
