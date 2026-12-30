import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { lightApp } from '../lib/flavour';
import { tick } from '../lib/haptics';
import { QUICK_MS } from '../lib/motion';
import type { Tab } from '../lib/tabTips';
import { Pop, Reveal } from './ui/Appear';
import { StickerIcon } from './ui/Icons';
import { Press } from './ui/Press';

/** Icons only, so the names are for screen readers. */
export const TABS = [
  { key: 'quest', name: 'Quest', icon: 'flag' },
  { key: 'explore', name: 'Explore', icon: 'compass' },
  { key: 'saved', name: 'Saved', icon: 'bookmark' },
  { key: 'badges', name: 'Stickers', icon: 'sticker' },
  { key: 'me', name: 'Me', icon: 'person' },
] as const satisfies { key: Tab; name: string; icon: string }[];

/** The tabs that this app has. */
const HAS = lightApp ? TABS.filter(({ key }) => key === 'explore' || key === 'saved') : TABS;

export function TabBar({ tab, unopened, onChange }: { tab: Tab; /** Marked with a dot, for someone new. */ unopened: Tab[]; onChange(tab: Tab): void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: insets.bottom, backgroundColor: p.bg, borderTopColor: p.line }]}
    >
      {HAS.map(({ key, name, icon }) => (
        <Press
          key={key}
          sound="tab"
          onPress={() => {
            tick();
            onChange(key);
          }}
          accessibilityRole="tab"
          accessibilityLabel={unopened.includes(key) ? `${name}, not opened yet` : name}
          accessibilityHint={!lightApp && key === 'explore' && key === tab ? 'Switches between the list and the map' : undefined}
          accessibilityState={{ selected: key === tab }}
          style={styles.tab}
        >
          <Pop on={key === tab} by={1.15}><TabIcon icon={icon} on={key === tab} /></Pop>
          <Reveal from={0} pointerEvents="none" style={styles.dotPlace}>
            {unopened.includes(key) ? <View style={[styles.dot, { borderColor: p.bg }]} /> : null}
          </Reveal>
        </Press>
      ))}
    </View>
  );
}

const SIZE = 27;
/** The compass is drawn shorter than the others, and a circle looks smaller than it is. */
const COMPASS_SIZE = 30;

/** An outline that fills in when its tab is the one shown. */
function TabIcon({ icon, on }: { icon: (typeof TABS)[number]['icon']; on: boolean }) {
  const p = usePalette();
  const size = icon === 'compass' ? COMPASS_SIZE : SIZE;
  const [filled] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(filled, { toValue: on ? 1 : 0, duration: QUICK_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [filled, on]);
  return (
    <View>
      <Animated.View style={{ opacity: filled.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
        {icon === 'sticker'
          ? <StickerIcon size={size} color={p.mute} />
          : <Ionicons name={`${icon}-outline`} size={size} color={p.mute} />}
      </Animated.View>
      <Animated.View style={[styles.over, { opacity: filled }]}>
        {icon === 'sticker'
          ? <StickerIcon size={size} color={p.ink} filled />
          : <Ionicons name={icon} size={size} color={p.ink} />}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  // On the corner of the icon, with the bar's ground around it.
  dotPlace: { position: 'absolute', left: '50%', top: 9, marginLeft: 5 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, backgroundColor: theme.coming },
  over: { position: 'absolute', left: 0, top: 0 },
});
