import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';

/** Leave this much room under what scrolls beneath the fade, so that its end can clear it. */
export const FADE = 48;

/** What scrolls fading out above the buttons under it. Goes at the bottom of the scrolling part's parent, after it. */
export function FootFade({ tall = FADE }: { tall?: number }) {
  const { bg } = usePalette();
  return <View pointerEvents="none" style={[styles.fade, { height: tall, backgroundImage: `linear-gradient(${bg}00, ${bg})` }]} />;
}

const styles = StyleSheet.create({ fade: { position: 'absolute', left: 0, right: 0, bottom: 0 } });
