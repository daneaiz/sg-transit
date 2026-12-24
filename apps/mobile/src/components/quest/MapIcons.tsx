import { StyleSheet, View } from 'react-native';

const INK = '#fff';

/** A target: go to where I am. */
export function LocateIcon() {
  return (
    <View style={styles.box}>
      <View style={styles.ring} />
      <View style={styles.dot} />
      <View style={[styles.tick, { top: 0, left: 10, width: 2, height: 4 }]} />
      <View style={[styles.tick, { bottom: 0, left: 10, width: 2, height: 4 }]} />
      <View style={[styles.tick, { left: 0, top: 10, width: 4, height: 2 }]} />
      <View style={[styles.tick, { right: 0, top: 10, width: 4, height: 2 }]} />
    </View>
  );
}

/** Four corners: fit everything in. */
export function FitIcon() {
  return (
    <View style={styles.box}>
      <View style={[styles.corner, { top: 2, left: 2, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 3 }]} />
      <View style={[styles.corner, { top: 2, right: 2, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: 3 }]} />
      <View style={[styles.corner, { bottom: 2, left: 2, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: 3 }]} />
      <View style={[styles.corner, { bottom: 2, right: 2, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: 3 }]} />
    </View>
  );
}

/** A train seen from the front. */
export function TrainIcon({ color, windows }: { color: string; windows: string }) {
  return (
    <View style={styles.train}>
      <View style={[styles.cab, { backgroundColor: color }]}>
        <View style={[styles.windscreen, { backgroundColor: windows }]} />
        <View style={styles.lights}>
          <View style={[styles.light, { backgroundColor: windows }]} />
          <View style={[styles.light, { backgroundColor: windows }]} />
        </View>
      </View>
      <View style={styles.rails}>
        <View style={[styles.rail, { backgroundColor: color, transform: [{ rotate: '35deg' }] }]} />
        <View style={[styles.rail, { backgroundColor: color, transform: [{ rotate: '-35deg' }] }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 22, height: 22 },
  ring: { position: 'absolute', top: 3, left: 3, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: INK },
  dot: { position: 'absolute', top: 8, left: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: INK },
  tick: { position: 'absolute', backgroundColor: INK },
  train: { alignItems: 'center' },
  cab: { width: 15, height: 15, borderRadius: 4, padding: 2.5, justifyContent: 'space-between' },
  windscreen: { height: 5, borderRadius: 1 },
  lights: { flexDirection: 'row', justifyContent: 'space-between' },
  light: { width: 2.5, height: 2.5, borderRadius: 1.25 },
  rails: { flexDirection: 'row', justifyContent: 'space-between', width: 13, marginTop: 0.5 },
  rail: { width: 2, height: 4, borderRadius: 1 },
  corner: { position: 'absolute', width: 6, height: 6, borderColor: INK },
});
