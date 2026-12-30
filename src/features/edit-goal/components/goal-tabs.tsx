import { Pressable, View } from "react-native";

import { AppText } from "@/shared/ui/app-text";

export type GoalTab = "personalized" | "custom";

const TABS: readonly { value: GoalTab; label: string }[] = [
  { value: "personalized", label: "Personalized" },
  { value: "custom", label: "Custom" },
];

interface GoalTabsProps {
  value: GoalTab;
  onChange: (value: GoalTab) => void;
}

/**
 * The two kinds of goal, from the PNG exports of Figma `2039:5715` and `2066:5887` (2026-12-30): 44
 * tall, 12 from the content's edges, 16 apart, the active one with a 2 line at the bottom [C].
 */
export function GoalTabs({ value, onChange }: GoalTabsProps) {
  return (
    <View accessibilityRole="tablist" className="flex-row gap-4 px-3">
      {TABS.map((tab) => {
        const selected = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.value)}
            className={`min-h-control flex-1 items-center justify-center ${
              selected ? "border-b-2 border-tab-active" : ""
            }`}
          >
            <AppText
              variant="bodySecondary"
              tone={selected ? "tabActive" : "contentSecondary"}
              className="text-center"
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
