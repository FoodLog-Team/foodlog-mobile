import { Image, View, type ImageSourcePropType } from "react-native";

export interface OptionIllustration {
  source: ImageSourcePropType;
  width: number;
  height: number;
}

/**
 * Figma's illustration slot (`Imagen/activity`, `Imagen/calorie target`): 62×79 with the bitmap
 * centered and not clipped, so the slightly larger pictures overflow it as in Figma. The same
 * picture in both states. Decorative: the card's label already says what it is.
 */
export function OptionIllustrationSlot({ illustration }: { illustration: OptionIllustration }) {
  return (
    <View className="h-[79px] w-[62px] items-center justify-center" testID="option-illustration">
      <Image
        source={illustration.source}
        style={{ width: illustration.width, height: illustration.height }}
        resizeMode="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}
