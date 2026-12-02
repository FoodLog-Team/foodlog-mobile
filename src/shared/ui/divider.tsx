import { View } from "react-native";

/** Figma Divider 1135:2974: a 1px line across the content width [C]. */
export function Divider({ className }: { className?: string }) {
  return (
    <View
      accessible={false}
      className={["h-px w-full bg-divider", className].filter(Boolean).join(" ")}
    />
  );
}
