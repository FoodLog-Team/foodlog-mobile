import type { ReactNode } from "react";
import { Pressable, View, type PressableProps } from "react-native";

import { AppText } from "./app-text";

export type SelectableCardSize = "default" | "small";

export interface SelectableCardProps extends Omit<PressableProps, "children" | "style"> {
  title: string;
  description?: string;
  selected: boolean;
  /**
   * `default`: full-width row, 343×100 in Figma (activity level, plate size).
   * `small`: grid tile, 103×102 in Figma (plate type, goal).
   */
  size?: SelectableCardSize;
  /** Illustration or icon: right of the text (default) or under it (small). */
  media?: ReactNode;
  /** Layout classes for the card container (e.g. `flex-1` in a grid row). */
  className?: string;
}

/**
 * Figma Selectable Cards 660:1459: Default and Selected states in two sizes [C].
 * One option in a single-choice group, so it reports itself as a radio button.
 */
export function SelectableCard({
  title,
  description,
  selected,
  size = "default",
  media,
  disabled,
  className,
  accessibilityState,
  ...props
}: SelectableCardProps) {
  const isSmall = size === "small";

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={description ? `${title}, ${description}` : title}
      accessibilityState={{
        ...accessibilityState,
        checked: selected,
        disabled: Boolean(disabled),
      }}
      disabled={disabled}
      className={[
        "rounded-control border border-line",
        selected ? "bg-selected" : "",
        disabled ? "opacity-60" : "",
        isSmall
          ? "min-h-control items-center justify-center gap-2 p-2"
          : "min-h-[100px] w-full flex-row items-center gap-3 px-4 py-3",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <View className={isSmall ? "items-center gap-1" : "flex-1 gap-1"}>
        <AppText variant={isSmall ? "small" : "body"} className={isSmall ? "text-center" : ""}>
          {title}
        </AppText>
        {description ? (
          <AppText variant="small" tone="contentSecondary" className={isSmall ? "text-center" : ""}>
            {description}
          </AppText>
        ) : null}
      </View>
      {media ? <View accessible={false}>{media}</View> : null}
    </Pressable>
  );
}
