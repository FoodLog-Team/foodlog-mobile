import { View } from "react-native";

import { IconButton } from "./icon-button";
import { Logo } from "./logo";

export type AppHeaderProps =
  | {
      /** Top-level screens: logo on the left, menu button on the right. */
      variant: "menu";
      onMenuPress: () => void;
    }
  | {
      /** Pushed screens and flows: back on the left, optional close on the right. */
      variant: "back";
      onBackPress: () => void;
      /** Exits the whole flow, e.g. the scan flow. Omit to hide the button. */
      onClosePress?: () => void;
    };

/**
 * Screen header from the Figma screens: a 44px row, either logo + burger or
 * back + close (44×44 icon buttons) [C]. It doesn't handle the safe area; the screen
 * container does.
 */
export function AppHeader(props: AppHeaderProps) {
  return (
    <View className="h-control flex-row items-center justify-between">
      {props.variant === "menu" ? (
        <>
          <Logo size="small" />
          <IconButton icon="menu" accessibilityLabel="Open menu" onPress={props.onMenuPress} />
        </>
      ) : (
        <>
          <IconButton icon="arrow-left" accessibilityLabel="Back" onPress={props.onBackPress} />
          {props.onClosePress ? (
            <IconButton icon="close" accessibilityLabel="Close" onPress={props.onClosePress} />
          ) : null}
        </>
      )}
    </View>
  );
}
