import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { Appear } from './Appear';

/** About as soft as on the maps. */
const STRENGTH = 0.55;

/** Light around a lit dot, coming up as it is lit. Goes before the dot, in a box of the dot's size. */
export function Glow({ size }: { size: number }) {
  return (
    <Appear from={0} style={styles.glow}>
      <View style={{ width: size, height: size, borderRadius: size / 2, opacity: STRENGTH, boxShadow: `0 0 ${size * 0.4}px ${size * 0.1}px ${theme.accent}` }} />
    </Appear>
  );
}

const styles = StyleSheet.create({ glow: { position: 'absolute', top: 0, left: 0 } });
