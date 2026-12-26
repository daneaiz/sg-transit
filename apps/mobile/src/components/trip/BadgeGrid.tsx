import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { BADGES, badgeLevel, theme, type Badge, type Collection } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { amount, badgeProgress, barShare, nextLevel, type EarnedSticker } from '../../lib/badges';
import { tick } from '../../lib/haptics';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { TILT } from '../../lib/stickers';
import { Drawer } from '../ui/Drawer';
import { Press } from '../ui/Press';
import { Sparkles, type Spark } from '../ui/Sparkles';
import { Text } from '../ui/Text';
import { Sticker } from './Sticker';

const SIZE = 80;
const COLUMNS = 3;
/** Lets the page come in first. */
const LAND_WAIT_MS = 120;
const LAND_MS = 560;
/** Between one landing and the next. */
const TURN_MS = 260;
/** How long a sticker stays lit once it has landed, and then takes to go out. */
const LIT_MS = 2000;
const FADE_MS = 500;

// Darker than the yellow of the glow, to show on a white page.
const SPARKS: Spark[] = [
  { x: -46, y: -28, size: 18, color: '#e9ae00', turn: 0 },
  { x: 44, y: -40, size: 14, color: '#f2be0a', turn: 0.3 },
  { x: 52, y: 14, size: 18, color: '#e9ae00', turn: 0.55 },
  { x: -49, y: 20, size: 13, color: '#f2be0a', turn: 0.75 },
  { x: 0, y: -54, size: 12, color: '#e9ae00', turn: 0.15 },
];

const leaning = (id: string) => ({ transform: [{ rotate: `${TILT[id]}deg` }] });

/** Every badge, three to a row: its highest sticker, or an empty outline, and how far along the next is. */
export function BadgeGrid({ collection: c, onOpen, landing, onPlaced }: {
  collection: Collection; onOpen(badge: Badge): void;
  /** Stickers to land in their places, one after another. */
  landing: EarnedSticker[];
  /** How far down the grid the first of those is. */
  onPlaced(y: number): void;
}) {
  const p = usePalette();
  return (
    <View style={styles.grid}>
      {BADGES.map((b, i) => {
        const level = badgeLevel(b, c.badges);
        const next = nextLevel(b, c);
        const share = barShare(b, c);
        const progress = badgeProgress(b, c)?.text;
        const turn = landing.findIndex((l) => l.badge.id === b.id);
        const state = level === 0 ? 'not earned yet' : b.levels.length > 1 ? `level ${level} of ${b.levels.length}` : 'earned';
        return (
          <Press
            sinks
            key={b.id}
            onPress={() => onOpen(b)}
            accessibilityRole="button"
            accessibilityLabel={`${b.name}, ${state}.${next ? ` Next: ${next.how}` : ''}${progress ? `. ${progress}` : ''}`}
            onLayout={turn === 0 ? (e) => onPlaced(e.nativeEvent.layout.y) : undefined}
            // Over its neighbours as it lands.
            style={[styles.badge, turn >= 0 && { zIndex: landing.length - turn }]}
          >
            {turn >= 0 ? <Landing id={b.id} level={level} turn={turn} spot={i} /> : (
              <View style={level > 0 && leaning(b.id)}><Sticker id={b.id} level={level} size={SIZE} /></View>
            )}
            <Text style={[styles.name, { color: level > 0 ? p.ink : p.mute }]}>{b.name}</Text>
            {share === null ? null : (
              <View style={[styles.under, { backgroundColor: p.line }]}>
                <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: p.ink }]} />
              </View>
            )}
          </Press>
        );
      })}
    </View>
  );
}

/** A sticker coming down into its place, big at first, and lighting up for a moment once there. With Reduce Motion on it only fades in. */
function Landing({ id, level, turn, spot }: { id: string; level: number; turn: number; /** Its number in the grid, from 0. */ spot: number }) {
  const still = useReducedMotion();
  const [down] = useState(() => new Animated.Value(0));
  const [lit] = useState(() => new Animated.Value(0));
  const [out] = useState(() => new Animated.Value(1));
  const [over, setOver] = useState(false);
  useEffect(() => {
    const wait = LAND_WAIT_MS + turn * TURN_MS;
    const land = still ? MOVE_MS : LAND_MS;
    const run = Animated.parallel([
      Animated.timing(down, { toValue: 1, delay: wait, duration: land, easing: still ? SETTLE : Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(lit, { toValue: 1, delay: wait + land - 60, duration: MOVE_MS, easing: SETTLE, useNativeDriver: true }),
      Animated.timing(out, { toValue: 0, delay: wait + land + LIT_MS, duration: FADE_MS, useNativeDriver: true }),
    ]);
    run.start(({ finished }) => {
      if (finished) setOver(true);
    });
    const landed = setTimeout(tick, wait + land - 40);
    return () => {
      run.stop();
      clearTimeout(landed);
    };
  }, [down, lit, out, still, turn]);

  // It comes from about the middle of the screen, where the pack left it.
  const fromX = (1 - (spot % COLUMNS)) * 115;
  const fromY = (2 - Math.floor(spot / COLUMNS)) * 105;
  const falling = (outputRange: number[], inputRange = [0, 1]) => down.interpolate({ inputRange, outputRange });
  return (
    <View style={styles.place}>
      {over ? null : <Animated.View style={[styles.glow, { opacity: Animated.multiply(lit, out), transform: [{ scale: still ? 1 : lit.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
        <View style={[styles.ring, styles.outer]} />
        <View style={[styles.ring, styles.inner]} />
        <Sparkles sparks={SPARKS} />
      </Animated.View>}
      <Animated.View
        style={{
          // The first carries straight on from the pack; the others come in from nothing.
          opacity: turn === 0 && !still ? 1 : falling([0, 1, 1], [0, 0.25, 1]),
          transform: still ? leaning(id).transform : [
            { translateX: falling([fromX, 0]) },
            { translateY: falling([fromY, 0]) },
            { scale: falling([2.6, 0.88, 1], [0, 0.85, 1]) },
            { rotate: down.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', `${TILT[id]}deg`] }) },
          ],
        }}
      >
        <Sticker id={id} level={level} size={SIZE} />
      </Animated.View>
    </View>
  );
}

/** One badge up close: its levels, and how to earn the next. */
export function BadgeDrawer({ badge: b, collection: c, onClose }: { badge: Badge; collection: Collection; onClose(): void }) {
  const p = usePalette();
  const level = badgeLevel(b, c.badges);
  const next = nextLevel(b, c);
  const progress = badgeProgress(b, c);
  const many = b.levels.length > 1;
  return (
    <Drawer
      name={b.name}
      onClose={onClose}
      top={
        <View style={styles.detail}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{b.name}</Text>
          {many ? (
            <View style={styles.levels}>
              {b.levels.map((l, i) => {
                const has = i < level;
                return (
                  <View key={l.at} accessible accessibilityLabel={`${amount(b, l.at)}, ${has ? 'earned' : 'not earned yet'}`} style={styles.level}>
                    <Sticker id={b.id} level={has ? i + 1 : 0} size={96} />
                    <Text style={[styles.at, { color: has ? p.ink : p.mute }]}>{amount(b, l.at)}</Text>
                  </View>
                );
              })}
            </View>
          ) : <Sticker id={b.id} level={level} size={128} />}
          <Text style={[styles.how, { color: next ? p.ink : p.mute }]}>
            {next ? `${level > 0 ? 'Next: ' : ''}${next.how}` : many ? 'All three collected. Show-off 😎' : b.levels[0].how}
          </Text>
          {progress?.text ? (
            <>
              <View style={[styles.bar, { backgroundColor: p.line }]}>
                <View style={[styles.fill, { width: `${progress.share * 100}%`, backgroundColor: p.ink }]} />
              </View>
              <Text style={[styles.progress, { color: p.mute }]}>{progress.text}</Text>
            </>
          ) : many && !next ? null : (
            <Text style={[styles.progress, { color: p.mute }]}>{level > 0 ? 'Earned' : 'Not earned yet'}</Text>
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  badge: { width: '33.33%', alignItems: 'center', gap: 6 },
  place: { width: SIZE, height: SIZE },
  glow: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', backgroundColor: theme.accent },
  outer: { width: 100, height: 100, borderRadius: 50, opacity: 0.28 },
  inner: { width: 88, height: 88, borderRadius: 44, opacity: 0.4 },
  name: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  under: { width: 64, height: 5, borderRadius: 3, overflow: 'hidden' },
  detail: { alignItems: 'center', paddingTop: 4, paddingBottom: 20 },
  title: { marginBottom: 14, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  levels: { flexDirection: 'row', alignSelf: 'stretch' },
  level: { flex: 1, alignItems: 'center', gap: 4 },
  at: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  how: { marginTop: 18, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  bar: { alignSelf: 'stretch', height: 6, marginTop: 14, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  progress: { marginTop: 10, fontSize: 16 },
});
