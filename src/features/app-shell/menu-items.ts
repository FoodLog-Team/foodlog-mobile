import type { IconName } from "@/shared/ui/icon";

/** Drawer route names in src/app/(app)/(drawer). */
export type DrawerRouteName = "index" | "diary" | "profile";

export interface MenuItem {
  route: DrawerRouteName;
  label: string;
  icon: IconName;
}

/** Drawer menu entries, in Figma order (Diary Food section, drawer frames) [C]. */
export const menuItems: readonly MenuItem[] = [
  { route: "index", label: "Scan food", icon: "scan" },
  { route: "diary", label: "Food Diary", icon: "diary" },
  { route: "profile", label: "Profile", icon: "profile" },
];
