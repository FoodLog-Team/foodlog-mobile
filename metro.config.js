const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// inlineRem: 16 makes the Tailwind scale match Figma pixels (`p-4` = 16, `h-11` = 44).
// NativeWind's default is 14.
module.exports = withNativeWind(config, { input: "./global.css", inlineRem: 16 });
