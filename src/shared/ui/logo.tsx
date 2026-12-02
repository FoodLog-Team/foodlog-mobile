import { AppText } from "./app-text";

interface LogoProps {
  /** Figma Logo 705:1736: Default (126×40) and Small (88×32) [C]. */
  size?: "default" | "small";
  className?: string;
}

/**
 * The "Foodlog" wordmark. Rendered as Fredoka Bold text in the primary color until the
 * designer confirms whether the logo is text or an SVG asset [U].
 */
export function Logo({ size = "default", className }: LogoProps) {
  return (
    <AppText
      variant={size === "small" ? "logoSmall" : "logo"}
      tone="primary"
      accessibilityRole="image"
      accessibilityLabel="Foodlog"
      className={className}
    >
      Foodlog
    </AppText>
  );
}
