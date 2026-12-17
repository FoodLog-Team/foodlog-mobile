import { View } from "react-native";

interface PageIndicatorProps {
  /** Number of steps. */
  count: number;
  /** Zero-based index of the current step. */
  index: number;
  className?: string;
}

/**
 * Figma Page Indicator 589:2312: active step is a 20×8 pill, others are 8×8 dots,
 * 8px apart (4 steps = 68px) [C]. Pill #77A6AC, dots #CDD5D5, read from the UI kit and the
 * onboarding frames [C].
 */
export function PageIndicator({ count, index, className }: PageIndicatorProps) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${index + 1} of ${count}`}
      accessibilityValue={{ min: 1, max: count, now: index + 1 }}
      className={["flex-row items-center gap-2", className].filter(Boolean).join(" ")}
    >
      {Array.from({ length: count }, (_, step) => (
        <View
          key={step}
          testID={step === index ? "page-indicator-active" : "page-indicator-dot"}
          className={`h-2 rounded-full ${step === index ? "w-5 bg-indicator-active" : "w-2 bg-indicator-inactive"}`}
        />
      ))}
    </View>
  );
}
