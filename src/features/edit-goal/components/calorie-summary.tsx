import { View } from "react-native";

import { AppText } from "@/shared/ui/app-text";

interface CalorieSummaryProps {
  /** `null` while there is no total: shows "–". */
  kcal: number | null;
  /** One line under the number that says what it is. */
  caption: string;
  /** The caption says why the number can't be saved. */
  isError?: boolean;
}

/**
 * The calorie box at the top of Edit goal, 12 padding, 8 between number and caption. The same in
 * Figma's Custom frame `2066:5887` and in the PNG export of the Personalized frame `2039:5715`,
 * both from 2026-12-30 [C].
 */
export function CalorieSummary({ kcal, caption, isError = false }: CalorieSummaryProps) {
  return (
    <View
      accessible
      className="items-center gap-2 rounded-control border border-selected-line bg-card py-3"
      testID="calorie-summary"
    >
      <AppText variant="h2" tone="contentBody" className="text-center">
        {kcal === null ? "–" : `${kcal.toLocaleString("en-US")} kcal`}
      </AppText>
      <AppText
        variant="small"
        tone={isError ? "danger" : "contentSecondary"}
        className="text-center"
      >
        {caption}
      </AppText>
    </View>
  );
}
