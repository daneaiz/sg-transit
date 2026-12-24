/** Barlow, with its letters in the middle of the line. Made by scripts/centre-fonts.mjs. */
export const FONT_FILES = {
  Barlow_400Regular: require('../../assets/fonts/Barlow_400Regular.ttf'),
  Barlow_500Medium: require('../../assets/fonts/Barlow_500Medium.ttf'),
  Barlow_600SemiBold: require('../../assets/fonts/Barlow_600SemiBold.ttf'),
  Barlow_700Bold: require('../../assets/fonts/Barlow_700Bold.ttf'),
  BarlowSemiCondensed_700Bold: require('../../assets/fonts/BarlowSemiCondensed_700Bold.ttf'),
};

export const FONTS = {
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semi: 'Barlow_600SemiBold',
  bold: 'Barlow_700Bold',
  condensed: 'BarlowSemiCondensed_700Bold',
} as const;
