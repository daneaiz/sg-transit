import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import type { useBusAlert } from '../hooks/useBusAlert';
import { usePalette } from '../hooks/usePalette';
import { openSettings } from '../lib/openSettings';
import { canAlert } from '../lib/phoneAlerts';
import { Reveal } from './ui/Appear';
import { BellIcon } from './ui/Icons';
import { LoadingDots } from './ui/Loading';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

/** "Notify me, 16 min bus": the rider is told about that one bus, once. Then says so, with a way to call it off. */
export function AlertButton({ state, ask, cancel }: ReturnType<typeof useBusAlert>) {
  const p = usePalette();
  if (!canAlert) return null;
  const off = state.is === 'off' ? state : null;
  const ready = off !== null && off.bus !== null && !off.busy;
  const ink = ready ? p.ink : p.mute;
  const label = off?.bus ? `Notify me, ${off.bus} bus` : 'Notify me';
  // Each fades over the other, in the same place.
  return (
    <View style={styles.place}>
      <Reveal from={0} style={styles.whole}>
        {off ? (
          <Press onPress={ask} disabled={!ready} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !ready, busy: off.busy }} style={styles.ask}>
            <BellIcon size={20} color={ink} />
            <Text style={[styles.label, { color: ink }]}>{label}</Text>
            {off.busy ? <LoadingDots color={p.mute} /> : null}
          </Press>
        ) : null}
      </Reveal>
      <Reveal from={0} style={styles.whole}>
        {state.is === 'on' ? (
          <Panel
            title={`Alert on for the ${state.bus} bus`} text={state.walk > 0 ? 'When to leave, then 2 min before' : 'We’ll tell you 2 min before'}
            action="Cancel" onPress={cancel} icon={<BellIcon size={20} color={p.ink} filled />}
          />
        ) : state.is === 'blocked' ? (
          <Panel title="Notifications are off" text="Turn them on in Settings" action="Settings" onPress={openSettings} icon={<BellIcon size={20} color={p.mute} />} />
        ) : null}
      </Reveal>
    </View>
  );
}

function Panel({ icon, title, text, action, onPress }: { icon: ReactNode; title: string; text: string; action: string; onPress(): void }) {
  const p = usePalette();
  return (
    <View style={[styles.panel, { backgroundColor: p.panel }]}>
      {icon}
      <View accessible accessibilityLiveRegion="polite" style={styles.words}>
        <Text numberOfLines={1} style={[styles.title, { color: p.ink }]}>{title}</Text>
        <Text numberOfLines={1} style={[styles.text, { color: p.mute }]}>{text}</Text>
      </View>
      <Press onPress={onPress} accessibilityRole="button" style={styles.action}>
        <Text style={[styles.actionText, { color: p.ink }]}>{action}</Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { height: 56, marginTop: 6 },
  whole: { ...StyleSheet.absoluteFill },
  ask: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontSize: 17, fontWeight: '600' },
  panel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 4, borderRadius: theme.radius },
  words: { flex: 1 },
  title: { fontSize: 16, lineHeight: 20, fontWeight: '700' },
  text: { fontSize: 14, lineHeight: 18 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  actionText: { fontSize: 16, fontWeight: '600' },
});
