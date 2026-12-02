import { Pressable, type PressableProps } from "react-native";

import { useThemeColors } from "@/shared/theme/theme";

import { Icon, type IconName } from "./icon";

export interface IconButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: IconName;
  /** Required: an icon alone has no text for screen readers. */
  accessibilityLabel: string;
  /** Layout classes for the 44×44 container. */
  className?: string;
}

/**
 * Figma Button "Icon Gost" variant: a 44×44 touch target around a 24px icon [C].
 * Used for back, close, menu and the password visibility toggle.
 */
export function IconButton({
  icon,
  disabled,
  className,
  accessibilityState,
  ...props
}: IconButtonProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={4}
      className={["size-control items-center justify-center", className].filter(Boolean).join(" ")}
      {...props}
    >
      {({ pressed }) => (
        <Icon
          name={icon}
          // Kit states: default gray-100, pressed gray-60, disabled gray-30 [I].
          color={
            disabled ? colors.contentMuted : pressed ? colors.contentSecondary : colors.content
          }
        />
      )}
    </Pressable>
  );
}
