import { StyleSheet, View } from 'react-native';

/** A map-tack: outlined, or filled when `filled`. */
export function PinIcon({ color, filled }: { color: string; filled: boolean }) {
  return (
    <View style={styles.pin}>
      <View style={[styles.head, { borderColor: color }, filled && { backgroundColor: color }]} />
      <View style={[styles.plate, { backgroundColor: color }]} />
      <View style={[styles.needle, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: { alignItems: 'center' },
  head: { width: 7, height: 7, borderWidth: 1.5, borderBottomWidth: 0, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  plate: { width: 11, height: 1.5, borderRadius: 1 },
  needle: { width: 1.5, height: 4 },
});
