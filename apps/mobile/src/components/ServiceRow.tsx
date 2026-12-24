import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { POINTS, etaLabel, theme, type NextBus, type ServiceRow as Row } from '@transport/shared';
import { crowdLabel, deckLabel } from '../lib/stopView';
import { BusIcon } from './BusIcon';
import { PinIcon } from './PinIcon';

type Props = {
  row: Row;
  now: number;
  stale: boolean;
  to?: string;
  /** Buses only, for where the service is already named. Its number stays when `to` must tell two apart. */
  bare?: boolean;
  /** Makes the number a button that pins the service. */
  pin?: { on: boolean; onToggle(): void };
  /** Offers to ride the service. */
  ride?: { isNew: boolean; onPress(): void };
};

/** One service at a stop: its number, then its next buses with their time, deck and anything unusual. */
export function ServiceRow({ row, now, stale, to, bare, pin, ride }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const buses = row.operating
    ? row.next
        .map((b) => ({ label: etaLabel(b.eta, now), bus: b }))
        .filter((x): x is { label: string; bus: NextBus } => x.label !== null)
    : [];
  const number = (
    <>
      <Text
        style={[
          styles.service,
          { color: buses.length > 0 ? p.ink : p.mute },
          pin?.on && styles.pinnedService,
        ]}
      >
        {row.service}
      </Text>
      {to ? <Text style={[styles.to, { color: p.mute }]} numberOfLines={2}>to {to}</Text> : null}
    </>
  );
  return (
    <View style={bare ? null : [styles.outer, { borderBottomColor: p.line }]}>
      <View style={styles.row}>
        {pin ? (
          <Pressable
            onPress={pin.onToggle}
            accessibilityRole="button"
            accessibilityLabel={`Bus ${row.service}${to ? ` to ${to}` : ''}. ${pin.on ? 'Unpin' : 'Pin to top'}`}
            style={styles.serviceCol}
          >
            {number}
            <View style={styles.pin}>
              <PinIcon color={pin.on ? p.ink : p.mute} filled={pin.on} />
              <Text style={[styles.pinText, { color: pin.on ? p.ink : p.mute }]}>{pin.on ? 'Pinned' : 'Pin'}</Text>
            </View>
          </Pressable>
        ) : bare && !to ? null : (
          <View style={styles.serviceCol}>{number}</View>
        )}
        {buses.length === 0 ? (
          <Text style={[styles.idle, { color: p.mute }]}>{row.operating ? 'No estimate' : 'Not operating now'}</Text>
        ) : (
          <View accessible style={styles.buses}>
            {buses.map((x, i) => <Bus key={i} label={x.label} bus={x.bus} stale={stale} />)}
            {/* Keeps the columns lined up when fewer than three buses are due. */}
            {Array.from({ length: Math.max(0, 3 - buses.length) }, (_, i) => <View key={`gap-${i}`} style={styles.gap} />)}
          </View>
        )}
      </View>
      {ride ? (
        <Pressable
          onPress={ride.onPress}
          accessibilityRole="button"
          accessibilityLabel={`Ride bus ${row.service}${to ? ` to ${to}` : ''}`}
          hitSlop={{ top: 4, bottom: 8 }}
          style={styles.ride}
        >
          <Text style={[styles.rideText, { color: p.ink }]}>Ride this bus ›</Text>
          {ride.isNew ? <Text style={styles.first}>First ride +{POINTS.firstRide} XP</Text> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

function Bus({ label, bus, stale }: { label: string; bus: NextBus; stale: boolean }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const arriving = label === 'Arr' && !stale;
  const fill = arriving ? theme.arriving : p.panel;
  const ink = arriving ? theme.onAccent : stale ? p.mute : p.ink;
  const soft = arriving ? theme.onAccent : p.mute;
  const crowd = crowdLabel(bus.load);
  return (
    <View style={[styles.bus, { backgroundColor: fill }]}>
      <Text style={[styles.time, { color: ink }]}>{label}</Text>
      <BusIcon type={bus.type} color={soft} windows={fill} />
      <Text style={[styles.small, { color: soft }]}>{deckLabel(bus.type)}</Text>
      {crowd ? <Text style={styles.crowd}>{crowd}</Text> : null}
      {bus.wheelchair ? null : <Text style={[styles.small, { color: soft }]}>No wheelchair</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Under the times, past the service number.
  ride: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, marginLeft: 80, marginBottom: -6 },
  rideText: { fontSize: 14, fontWeight: '700' },
  first: {
    paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden', fontSize: 12, lineHeight: 18, fontWeight: '700',
    color: theme.onAccent, backgroundColor: theme.accent,
  },
  serviceCol: { width: 72, minHeight: 56, alignItems: 'flex-start', justifyContent: 'center' },
  service: { fontSize: 22, fontWeight: '800' },
  pinnedService: {
    marginLeft: -4, paddingHorizontal: 6, borderRadius: theme.radius, overflow: 'hidden',
    color: theme.onAccent, backgroundColor: theme.accent,
  },
  pin: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 4 },
  pinText: { fontSize: 13, fontWeight: '600' },
  to: { fontSize: 12 },
  buses: { flex: 1, flexDirection: 'row', gap: 8 },
  gap: { flex: 1, paddingHorizontal: 4 },
  bus: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 8, borderRadius: theme.radius },
  time: { fontSize: 17, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { fontSize: 12, lineHeight: 16, fontWeight: '600', textAlign: 'center' },
  crowd: {
    paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden', fontSize: 12, lineHeight: 18, fontWeight: '700',
    color: theme.onAccent, backgroundColor: theme.highlight,
  },
  idle: { flex: 1, fontSize: 15 },
});
