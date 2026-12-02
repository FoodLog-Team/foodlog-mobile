import { Linking, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SUPPORT_EMAIL } from "@/shared/config/support";
import { useThemeColors } from "@/shared/theme/theme";
import { AppText } from "@/shared/ui/app-text";
import { Button } from "@/shared/ui/button";
import { Divider } from "@/shared/ui/divider";
import { DrawerItem } from "@/shared/ui/drawer-item";
import { Icon } from "@/shared/ui/icon";
import { IconButton } from "@/shared/ui/icon-button";
import { Logo } from "@/shared/ui/logo";

import { menuItems, type DrawerRouteName } from "../menu-items";

export interface DrawerMenuProps {
  activeRoute: string;
  onNavigate: (route: DrawerRouteName) => void;
  onClose: () => void;
  /** Developer-only shortcut to the UI kit gallery. Hidden when omitted. */
  onOpenUiKit?: () => void;
}

/**
 * Full-screen menu from the Figma drawer frames (1119:2656, 1150:3114): logo + close,
 * "Menu", the three destinations, a divider and "Need help?" with the support email [C].
 * The Language section is left out: the MVP is English only.
 * Exact spacing and the "Menu" / "Need help?" text styles aren't confirmed [U].
 */
export function DrawerMenu({ activeRoute, onNavigate, onClose, onOpenUiKit }: DrawerMenuProps) {
  const colors = useThemeColors();

  return (
    <SafeAreaView className="flex-1 bg-background px-screen pt-4" edges={["top", "bottom"]}>
      <View className="h-control flex-row items-center justify-between">
        <Logo size="small" />
        <IconButton icon="close" accessibilityLabel="Close menu" onPress={onClose} />
      </View>

      <AppText variant="h4" accessibilityRole="header" className="mb-3 mt-6">
        Menu
      </AppText>
      <View className="gap-2">
        {menuItems.map((item) => (
          <DrawerItem
            key={item.route}
            label={item.label}
            icon={item.icon}
            active={activeRoute === item.route}
            onPress={() => onNavigate(item.route)}
          />
        ))}
      </View>
      <Divider className="my-6" />

      {onOpenUiKit ? (
        <Button label="Open UI kit (dev)" variant="ghost" fullWidth={false} onPress={onOpenUiKit} />
      ) : null}

      <View className="mt-auto gap-2 pb-4">
        <AppText variant="h4" accessibilityRole="header">
          Need help?
        </AppText>
        <AppText variant="small" tone="contentSecondary">
          Have a question? Contact our support team by email.
        </AppText>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Email support at ${SUPPORT_EMAIL}`}
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          className="min-h-control flex-row items-center gap-2"
        >
          <Icon name="email" color={colors.contentSecondary} />
          <AppText variant="small" tone="contentSecondary">
            {SUPPORT_EMAIL}
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
