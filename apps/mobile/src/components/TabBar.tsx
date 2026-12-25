import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../hooks/usePalette';
import { tick } from '../lib/haptics';
import { QUICK_MS } from '../lib/motion';
import { Pop } from './ui/Appear';
import { Press } from './ui/Press';

export type Tab = 'quest' | 'explore' | 'saved' | 'badges' | 'me';

/** Icons only, so the names are for screen readers. */
const TABS = [
  { key: 'quest', name: 'Quest', icon: 'flag' },
  { key: 'explore', name: 'Explore', icon: 'compass' },
  { key: 'saved', name: 'My Stops', icon: 'bookmark' },
  { key: 'badges', name: 'Stickers', icon: 'sticker' },
  { key: 'me', name: 'Me', icon: 'person' },
] as const satisfies { key: Tab; name: string; icon: string }[];

export function TabBar({ tab, onChange }: { tab: Tab; onChange(tab: Tab): void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: insets.bottom, backgroundColor: p.bg, borderTopColor: p.line }]}
    >
      {TABS.map(({ key, name, icon }) => (
        <Press
          key={key}
          onPress={() => {
            tick();
            onChange(key);
          }}
          accessibilityRole="tab"
          accessibilityLabel={name}
          accessibilityState={{ selected: key === tab }}
          style={styles.tab}
        >
          <Pop on={key === tab} by={1.15}><TabIcon icon={icon} on={key === tab} /></Pop>
        </Press>
      ))}
    </View>
  );
}

const SIZE = 27;

/** An outline that fills in when its tab is the one shown. */
function TabIcon({ icon, on }: { icon: (typeof TABS)[number]['icon']; on: boolean }) {
  const p = usePalette();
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
          ? <MaterialCommunityIcons name="sticker-outline" size={SIZE} color={p.mute} />
          : <Ionicons name={`${icon}-outline`} size={SIZE} color={p.mute} />}
      </Animated.View>
      <Animated.View style={[styles.over, { opacity: filled }]}>
        {icon === 'sticker'
          ? <MaterialCommunityIcons name="sticker" size={SIZE} color={p.ink} />
          : <Ionicons name={icon} size={SIZE} color={p.ink} />}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute', left: 0, top: 0 },
});
