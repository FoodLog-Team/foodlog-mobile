import {
  ArrowLeft,
  Calendar,
  Check,
  EditPencil,
  Eye,
  EyeClosed,
  Gym,
  JournalPage,
  Mail,
  Menu,
  ScanBarcode,
  StatDown,
  StatUp,
  User,
  Xmark,
} from "iconoir-react-native";

import { layout } from "@/shared/theme/tokens";
import { useThemeColors } from "@/shared/theme/theme";

/**
 * Icons from the Figma kit (Icon 442:1498, 24×24). The designer's moodboard points to
 * Iconoir, so the kit icons map to their closest Iconoir glyphs [I: not compared
 * glyph by glyph]. Apple, Google and Language icons are left out: social login and
 * language switching are out of the MVP scope.
 *
 * This file is the only place that imports the icon library, so the source can be
 * swapped (e.g. for SVGs exported from Figma) without touching any screen.
 */
const icons = {
  "arrow-left": ArrowLeft,
  calendar: Calendar,
  check: Check,
  close: Xmark,
  diary: JournalPage,
  edit: EditPencil,
  email: Mail,
  eye: Eye,
  "eye-closed": EyeClosed,
  gym: Gym,
  menu: Menu,
  profile: User,
  scan: ScanBarcode,
  "stat-down": StatDown,
  "stat-up": StatUp,
};

export type IconName = keyof typeof icons;

export const iconNames = Object.keys(icons) as IconName[];

interface IconProps {
  name: IconName;
  /** Defaults to the Figma icon size, 24. */
  size?: number;
  /** Defaults to the main content color. */
  color?: string;
}

/** Decorative icon. Give the surrounding control an accessibility label instead. */
export function Icon({ name, size = layout.icon, color }: IconProps) {
  const colors = useThemeColors();
  const Glyph = icons[name];

  return (
    <Glyph
      width={size}
      height={size}
      color={color ?? colors.content}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID={`icon-${name}`}
    />
  );
}
