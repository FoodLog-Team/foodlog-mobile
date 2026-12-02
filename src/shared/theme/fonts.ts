import { Fredoka_700Bold } from "@expo-google-fonts/fredoka/700Bold";
import { Nunito_600SemiBold } from "@expo-google-fonts/nunito/600SemiBold";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";

import { fontFamily } from "./tokens";

/**
 * Font files for `useFonts`, keyed by the family names in tokens.js. Only the weights
 * the Figma type scale uses are loaded; per-weight imports keep the other weights out
 * of the bundle.
 */
export const fontAssets = {
  [fontFamily.fredokaBold]: Fredoka_700Bold,
  [fontFamily.nunitoSemiBold]: Nunito_600SemiBold,
  [fontFamily.jakartaMedium]: PlusJakartaSans_500Medium,
  [fontFamily.jakartaSemiBold]: PlusJakartaSans_600SemiBold,
};
