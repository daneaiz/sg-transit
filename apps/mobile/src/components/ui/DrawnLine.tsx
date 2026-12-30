import { Animated, StyleSheet, View } from 'react-native';
import type { Seg } from '../../lib/welcome';

/** A line made of straight pieces, drawn as far as `at` has come along it, from 0 to 1. For where there is no map to draw it. */
export function DrawnLine({ at, pieces, color, wide }: { at: Animated.Value; pieces: Seg[]; color: string; wide: number }) {
  const joint = { left: -wide / 2, top: -wide / 2, width: wide, height: wide, borderRadius: wide / 2, backgroundColor: color };
  return pieces.map(({ x, y, length, turn, from, to }, i) => (
    <View key={i} style={[styles.point, { left: x, top: y }]}>
      <Animated.View style={[styles.over, joint, { opacity: at.interpolate({ inputRange: [from, from + 0.0001], outputRange: [0, 1], extrapolate: 'clamp' }) }]} />
      <Animated.View
        style={[styles.over, styles.piece, {
          top: -wide / 2, width: length, height: wide, backgroundColor: color,
          transform: [{ rotate: `${turn}rad` }, { scaleX: at.interpolate({ inputRange: [from, to], outputRange: [0, 1], extrapolate: 'clamp' }) }],
        }]}
      />
    </View>
  ));
}

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  over: { position: 'absolute' },
  piece: { left: 0, transformOrigin: '0% 50%' },
});
