import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { NextBus } from '@transport/shared';

type Name = ComponentProps<typeof Feather>['name'];

/** A line icon. Buses, trains, pins and roads are drawn below, as the set has none that fit. */
export function Icon({ name, size = 22, color }: { name: Name; size?: number; color: string }) {
  return <Feather name={name} size={size} color={color} />;
}

type Drawn = { size?: number; color: string };

/** The front of a bus. Drawn on a grid of 24. */
export function BusIcon({ size = 22, color }: Drawn) {
  const u = size / 24;
  const w = Math.max(2, 2 * u);
  const foot = { position: 'absolute' as const, top: 17 * u, width: w, height: 3.2 * u, borderRadius: w / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.abs, { left: 3 * u, top: 3 * u, width: 18 * u, height: 15 * u, borderRadius: 3.5 * u, borderWidth: w, borderColor: color }]} />
      <View style={[styles.abs, { left: 4 * u, top: 10.5 * u, width: 16 * u, height: w, backgroundColor: color }]} />
      <View style={[foot, { left: 6.5 * u }]} />
      <View style={[foot, { right: 6.5 * u }]} />
    </View>
  );
}

/** A bus stop's sign: a pole with a small board on it. */
export function StopSignIcon({ size = 22, color }: Drawn) {
  const u = size / 24;
  // Thinner when small, like the icons of the set.
  const w = size > 16 ? Math.max(2, 2 * u) : 2 * u;
  const bar = { position: 'absolute' as const, height: w, borderRadius: w / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={[styles.abs, {
          left: 6.5 * u, top: 4 * u, width: 13 * u, height: 9.5 * u, borderWidth: w, borderColor: color,
          borderTopRightRadius: 2.5 * u, borderBottomRightRadius: 2.5 * u,
        }]}
      />
      <View style={[styles.abs, { left: 6.5 * u, top: 0.8 * u, width: w, height: 22 * u, borderRadius: w / 2, backgroundColor: color }]} />
      <View style={[bar, { left: 10.8 * u, top: 8.75 * u - w / 2, width: 4.8 * u }]} />
      <View style={[bar, { left: 3.5 * u, top: 23 * u - w, width: 6 * u + w }]} />
    </View>
  );
}

/** A gate in a fence. */
export function GateIcon({ size = 22, color }: Drawn) {
  const u = size / 24;
  const w = size > 16 ? Math.max(2, 2 * u) : 2.4 * u;
  const bar = { position: 'absolute' as const, borderRadius: w / 2, backgroundColor: color };
  const post = (x: number, top: number, end: number) => <View style={[bar, { left: x * u - w / 2, top: top * u, width: w, height: (end - top) * u }]} />;
  const rail = (y: number) => <View style={[bar, { left: 4 * u, top: y * u - w / 2, width: 16 * u, height: w }]} />;
  return (
    <View style={{ width: size, height: size }}>
      {post(4, 4, 22)}
      {post(20, 4, 22)}
      {post(9.3, 8, 17)}
      {post(14.7, 8, 17)}
      {rail(8)}
      {rail(17)}
    </View>
  );
}

/** The front of a train, on its rails. */
export function TrainIcon({ size = 22, color }: Drawn) {
  const u = size / 24;
  const w = Math.max(2, 2 * u);
  const rail = { position: 'absolute' as const, top: 16.6 * u, width: w, height: 5.4 * u, borderRadius: w / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.abs, { left: 4 * u, top: 2 * u, width: 16 * u, height: 16 * u, borderRadius: 5 * u, borderWidth: w, borderColor: color }]} />
      <View style={[styles.abs, { left: 5 * u, top: 9.5 * u, width: 14 * u, height: w, backgroundColor: color }]} />
      <View style={[rail, { left: 6.2 * u, transform: [{ rotate: '32deg' }] }]} />
      <View style={[rail, { right: 6.2 * u, transform: [{ rotate: '-32deg' }] }]} />
    </View>
  );
}

const DECKS: Record<NextBus['type'], { source: number; width: number; height: number }> = {
  SD: { source: require('../../../assets/images/bus-single.png'), width: 28, height: 22 },
  DD: { source: require('../../../assets/images/bus-double.png'), width: 28, height: 24 },
  BD: { source: require('../../../assets/images/bus-bendy.png'), width: 35, height: 22 },
};

/** A bus from the side: one deck or two; a bendy bus is longer, with a joint. All stand on the same line. */
export function DeckIcon({ type, color }: { type: NextBus['type']; color: string }) {
  const { source, width, height } = DECKS[type] ?? DECKS.SD;
  // The double decker is taller: the extra goes above the row, so the wheels stay on the same line.
  return <Image source={source} tintColor={color} style={{ width, height, marginTop: 22 - height }} />;
}

/** A bookmark: outlined, or filled when `filled`. The fill lies under the outline, in the same shape. */
export function BookmarkIcon({ size = 22, color, filled }: Drawn & { filled?: boolean }) {
  const u = size / 24;
  const tail = { position: 'absolute' as const, top: 16 * u, borderTopWidth: 5 * u, borderTopColor: color };
  return (
    <View style={{ width: size, height: size }}>
      {filled ? (
        <>
          <View style={[styles.abs, { left: 5 * u, top: 3 * u, width: 14 * u, height: 13.2 * u, borderRadius: u, backgroundColor: color }]} />
          <View style={[tail, { left: 5 * u, borderRightWidth: 7 * u, borderRightColor: 'transparent' }]} />
          <View style={[tail, { left: 12 * u, borderLeftWidth: 7 * u, borderLeftColor: 'transparent' }]} />
        </>
      ) : null}
      <View style={styles.abs}><Icon name="bookmark" size={size} color={color} /></View>
    </View>
  );
}

const STICKER = require('../../../assets/images/icon-sticker.png');
const STICKER_OUTLINE = require('../../../assets/images/icon-sticker-outline.png');

/** A sticker with a peeled corner. A picture, drawn to match the lines of the tab bar's Ionicons, which have no sticker. */
export function StickerIcon({ size = 22, color, filled }: Drawn & { filled?: boolean }) {
  return <Image source={filled ? STICKER : STICKER_OUTLINE} tintColor={color} style={{ width: size, height: size }} />;
}

const ROUTE = require('../../../assets/images/icon-route.png');

/** A route from one stop to another. */
export function RouteIcon({ size = 22, color }: Drawn) {
  return <Image source={ROUTE} tintColor={color} style={{ width: size, height: size }} />;
}

/** A map-tack: outlined, or filled when `filled`. */
export function PinIcon({ color, filled, big }: { color: string; filled: boolean; /** To tap, beside a bookmark. */ big?: boolean }) {
  return (
    <View style={styles.pin}>
      <View style={[styles.head, big && styles.bigHead, { borderColor: color }, filled && { backgroundColor: color }]} />
      <View style={[styles.plate, big && styles.bigPlate, { backgroundColor: color }]} />
      <View style={[styles.needle, big && styles.bigNeedle, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  pin: { alignItems: 'center' },
  head: { width: 8, height: 8, borderWidth: 1.5, borderBottomWidth: 0, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  plate: { width: 12, height: 1.5, borderRadius: 1 },
  needle: { width: 1.5, height: 5 },
  bigHead: { width: 10, height: 10, borderWidth: 2, borderBottomWidth: 0 },
  bigPlate: { width: 15, height: 2 },
  bigNeedle: { width: 2, height: 6 },
});
