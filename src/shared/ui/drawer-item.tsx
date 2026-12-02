import { Pressable, type PressableProps } from "react-native";

import { useThemeColors } from "@/shared/theme/theme";

import { AppText } from "./app-text";
import { Icon, type IconName } from "./icon";

export interface DrawerItemProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  icon: IconName;
  active: boolean;
  className?: string;
}

/**
 * Figma Drawer Tab 1117:2417: icon + label, 44px tall; the active item has an accent
 * fill [C]. Label text style isn't confirmed [U]: small text for now.
 */
export function DrawerItem({
  label,
  icon,
  active,
  className,
  accessibilityState,
  ...props
}: DrawerItemProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ ...accessibilityState, selected: active }}
      className={[
        "min-h-control w-full flex-row items-center gap-3 rounded-control px-3",
        active ? "bg-accent" : "active:bg-selected",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <Icon name={icon} color={active ? colors.onPrimary : colors.content} />
      <AppText variant="small" tone={active ? "onPrimary" : "content"}>
        {label}
      </AppText>
    </Pressable>
  );
}
