import "../../global.css";

import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { getErrorMessage } from "@/shared/api/errors";
import { AppProviders } from "@/shared/providers/app-providers";
import { fontAssets } from "@/shared/theme/fonts";
import { themeStyles, useThemeColors, useThemeName } from "@/shared/theme/theme";
import { ErrorView } from "@/shared/ui/error-view";

// Keep the native splash screen up until the fonts are ready.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const themeName = useThemeName();
  const colors = useThemeColors();
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (fontError) {
      // Text falls back to the system font; the app stays usable.
      console.warn("Fonts failed to load", fontError);
    }
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready, fontError]);

  if (!ready) {
    return null;
  }

  return (
    // The gesture root is required by the drawer's swipe gestures. It isn't a NativeWind
    // component, so it takes a plain style.
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* The theme's CSS variables are set here, so every `bg-*` / `text-*` class resolves. */}
      <View style={themeStyles[themeName]} className="flex-1 bg-background">
        <AppProviders>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            {/* Signed-in app. The auth task adds the session guard (Stack.Protected) here. */}
            <Stack.Screen name="(app)" />
            {/* Developer-only UI kit gallery; not part of release builds' navigation. */}
            <Stack.Protected guard={__DEV__}>
              <Stack.Screen name="(dev)/ui-kit" />
            </Stack.Protected>
          </Stack>
          <StatusBar style="dark" />
        </AppProviders>
      </View>
    </GestureHandlerRootView>
  );
}

/** Shown by Expo Router when a screen throws during render. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={themeStyles.light} className="flex-1">
      <ErrorView message={__DEV__ ? error.message : getErrorMessage(error)} onRetry={retry} />
    </View>
  );
}
