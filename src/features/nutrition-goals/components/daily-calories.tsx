import { ActivityIndicator, View } from "react-native";

import { useThemeColors } from "@/shared/theme/theme";
import { InfoRow } from "@/shared/ui/info-row";
import { InlineError } from "@/shared/ui/inline-error";

import { useNutritionTargetQuery } from "../hooks/use-nutrition-target";

/**
 * The "Daily calories" row of the Profile goal card (Figma `992:2368`). It loads the target itself,
 * so the Profile feature doesn't depend on this one; the route puts the two together.
 *
 * A failed refresh never hides the last loaded value: it stays, with the error and a retry below.
 */
export function DailyCalories() {
  const colors = useThemeColors();
  const { data: target, isPending, isError, isFetching, refetch } = useNutritionTargetQuery();

  return (
    <View>
      <InfoRow
        label="Daily calories"
        value={
          target ? (
            `${target.kcal.toLocaleString("en-US")} kcal`
          ) : isPending ? (
            <ActivityIndicator
              size="small"
              color={colors.primary}
              accessibilityLabel="Loading daily calories"
            />
          ) : null
        }
      />
      {isError ? (
        <InlineError
          message={
            target ? "Couldn't update your daily calories." : "Couldn't load your daily calories."
          }
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : null}
    </View>
  );
}
