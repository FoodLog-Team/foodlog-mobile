import { router } from "expo-router";
import { Drawer } from "expo-router/drawer";

import { useThemeColors } from "@/shared/theme/theme";

import { DrawerMenu } from "./components/drawer-menu";
import { menuItems } from "./menu-items";

/**
 * Signed-in app navigation: a drawer that opens as a full-screen menu, as in Figma.
 * Screens draw their own header (AppHeader), so the navigator's header is off.
 * Open/close animation isn't specified in Figma [U]: the platform default slide is used.
 */
export function AppDrawer() {
  const colors = useThemeColors();

  return (
    <Drawer
      drawerContent={({ state, navigation }) => (
        <DrawerMenu
          activeRoute={state.routes[state.index]?.name ?? "index"}
          onNavigate={(route) => {
            navigation.navigate(route);
            navigation.closeDrawer();
          }}
          onClose={() => navigation.closeDrawer()}
          onOpenUiKit={
            __DEV__
              ? () => {
                  navigation.closeDrawer();
                  router.push("/ui-kit");
                }
              : undefined
          }
        />
      )}
      screenOptions={{
        headerShown: false,
        drawerType: "front",
        drawerStyle: { width: "100%", backgroundColor: colors.background },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {menuItems.map((item) => (
        <Drawer.Screen key={item.route} name={item.route} options={{ title: item.label }} />
      ))}
    </Drawer>
  );
}
