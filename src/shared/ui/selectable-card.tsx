import type { ReactNode } from "react";
import { Pressable, View, type PressableProps } from "react-native";

import { AppText, type TextTone, type TextVariant } from "./app-text";

export type SelectableCardSize = "default" | "row" | "compact" | "control" | "small" | "tile";

export interface SelectableCardProps extends Omit<PressableProps, "children" | "style"> {
  title: string;
  description?: string;
  selected: boolean;
  /**
   * `default`: full-width row, at least 108 tall (activity level, weight goal, plate size).
   * `row`: full-width, 48 tall, only the title: a closed `default` card, e.g. in Edit goal.
   * `compact`: 48 tall with the title centered, e.g. the sex options in onboarding.
   * `control`: 44 tall with button text, e.g. the sex options in Personal information. Selected, it
   * changes only its fill, as in Figma.
   * `small`: grid tile, 103×102 in Figma (plate type).
   * `tile`: grid tile, 72 tall, title over an icon, e.g. the weight goals in Edit goal.
   */
  size?: SelectableCardSize;
  /** Illustration or icon: right of the text (default) or under it (small). */
  media?: ReactNode;
  /**
   * Full-width cards only: put `media` left of the text instead of right. With media on the left
   * the card follows Figma's option cards (`610:2522`): 12 left padding and 11 to the text, so a
   * 62-wide illustration puts the text 85 from the edge.
   */
  mediaPosition?: "start" | "end";
  /** Layout classes for the card container (e.g. `flex-1` in a grid row). */
  className?: string;
}

const sizeClasses: Record<SelectableCardSize, string> = {
  // Figma 610:2522 and 688:1558: 343×108, 16 padding, 12 between media and text [C].
  default: "min-h-[108px] w-full flex-row items-center gap-3 p-4",
  // Figma 2039:5715 (PNG export of 2026-12-30): 343×48, 12 padding, title on the left [C].
  row: "min-h-input w-full justify-center p-3",
  // Figma 551:1608 sex options: 48 tall, title centered [C].
  compact: "min-h-input items-center justify-center px-4 py-2",
  // Figma 1036:2965: 44 tall, #2F3232 button text; #868D8D outline also when selected [C].
  control: "min-h-control items-center justify-center px-2 py-2",
  small: "min-h-control items-center justify-center gap-2 p-2",
  // Figma 2039:5715 (PNG export of 2026-12-30): 163×72, 8 padding, 8 between title and icon [C].
  tile: "min-h-[72px] items-center justify-center gap-2 p-2",
};

const titleVariants: Record<SelectableCardSize, TextVariant> = {
  default: "h4",
  row: "h4",
  compact: "body",
  control: "button",
  small: "small",
  tile: "h4",
};

const titleTones: Record<SelectableCardSize, TextTone> = {
  default: "content",
  row: "content",
  compact: "content",
  control: "contentBody",
  small: "content",
  tile: "contentSecondary",
};

/**
 * Figma Selectable Cards 660:1459: Default and Selected states [C]. The kit and the onboarding
 * screens render the same colors: #F5F4EB fill with a 1px #868D8D outline, selected #CDD5D5 fill
 * with a #77A6AC outline, 8 corner radius. On full-width cards the title is H4 (Nunito SemiBold
 * 18) and the description body text in Gray 80, 8 apart.
 * One option in a single-choice group, so it reports itself as a radio button.
 */
export function SelectableCard({
  title,
  description,
  selected,
  size = "default",
  media,
  mediaPosition = "end",
  disabled,
  className,
  accessibilityState,
  ...props
}: SelectableCardProps) {
  const isRow = size === "default";
  const centered = !isRow && size !== "row";
  const mediaView = media ? <View accessible={false}>{media}</View> : null;
  const mediaFirst = isRow && mediaPosition === "start" && Boolean(media);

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
        "rounded-control border",
        selected ? "bg-selected" : "bg-card",
        selected && size !== "control" ? "border-selected-line" : "border-line",
        disabled ? "opacity-60" : "",
        mediaFirst
          ? "min-h-[108px] w-full flex-row items-center gap-[11px] py-3 pl-3 pr-4"
          : sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {mediaFirst ? mediaView : null}
      <View className={isRow ? "flex-1 gap-2" : centered ? "items-center gap-1" : "gap-1"}>
        <AppText
          variant={titleVariants[size]}
          tone={titleTones[size]}
          className={centered ? "text-center" : ""}
        >
          {title}
        </AppText>
        {description ? (
          <AppText
            variant={isRow ? "body" : "small"}
            tone={isRow ? "contentBody" : "contentSecondary"}
            className={centered ? "text-center" : ""}
          >
            {description}
          </AppText>
        ) : null}
      </View>
      {mediaFirst ? null : mediaView}
    </Pressable>
  );
}
