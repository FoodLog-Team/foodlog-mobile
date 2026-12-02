import { Stack } from "expo-router";

import { useThemeColors } from "@/shared/theme/theme";

/** Signed-in area. Holds the drawer now; the scan flow and meal details join it later. */
export default function AppLayout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  );
}
