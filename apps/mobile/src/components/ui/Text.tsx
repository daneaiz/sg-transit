import { isLoaded } from 'expo-font';
import type { Ref } from 'react';
import {
  StyleSheet, Text as NativeText, TextInput as NativeTextInput,
  type StyleProp, type TextInputInstance, type TextInputProps, type TextProps, type TextStyle,
} from 'react-native';
import { FONTS } from '../../lib/fonts';

/**
 * Picks the Barlow cut for a weight. Each weight is its own font, so the weight itself is dropped. If the fonts did
 * not load, the phone's own font is used.
 */
function inBarlow(style: StyleProp<TextStyle>, condensed = false): TextStyle {
  const { fontWeight = '400', ...rest } = StyleSheet.flatten(style) ?? {};
  const weight = Number(fontWeight === 'bold' ? 700 : fontWeight === 'normal' ? 400 : fontWeight);
  const family = condensed ? FONTS.condensed : weight >= 700 ? FONTS.bold : weight >= 600 ? FONTS.semi : weight >= 500 ? FONTS.medium : FONTS.regular;
  return isLoaded(family) ? { fontFamily: family, ...rest } : { fontWeight, ...rest };
}

/** All text in the app. `condensed` is for bus numbers and big XP. */
export function Text({ style, condensed, ...rest }: TextProps & { condensed?: boolean }) {
  return <NativeText {...rest} style={inBarlow(style, condensed)} />;
}

export function TextInput({ style, ...rest }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  return <NativeTextInput {...rest} style={inBarlow(style)} />;
}
