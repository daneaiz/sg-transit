import { StyleSheet, View } from 'react-native';
import { POINTS, etaLabel, type ServiceRow as Row } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { BusTimes } from './BusTimes';
import { Pop } from './ui/Appear';
import { PinIcon } from './ui/Icons';
import { Plate } from './ui/Plate';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

type Props = {
  row: Row;
  now: number;
  stale: boolean;
  /** Times are missing at this stop, so they are left out. */
  noTimes?: boolean;
  to?: string;
  pin: { on: boolean; onToggle(): void };
  /** Offers to ride the service. */
  ride?: { isNew: boolean; onPress(): void };
};

/** One service at a stop: its number, a pin, then its next buses. */
export function ServiceRow({ row, now, stale, noTimes, to, pin, ride }: Props) {
  const p = usePalette();
  const due = row.operating && row.next.some((b) => etaLabel(b.eta, now) !== null);
  const spoken = `${row.service}${to ? ` to ${to}` : ''}`;
  const rideButton = ride ? (
    <Press
      onPress={ride.onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ride bus ${spoken}`}
      hitSlop={{ top: 2, bottom: 6 }}
      style={[styles.ride, noTimes && styles.rideAlone]}
    >
      <Text style={[styles.rideText, { color: p.ink }]}>Ride this bus</Text>
      {ride.isNew ? <Text style={[styles.first, { color: p.mute }]}>+{POINTS.firstRide} XP first ride</Text> : null}
    </Press>
  ) : null;
  return (
    <View style={[styles.outer, { borderBottomColor: p.line }]}>
      <View style={styles.row}>
        <View style={styles.number}>
          <Plate label={row.service} faint={!due && !noTimes} />
          {to ? <Text style={[styles.to, { color: p.mute }]} numberOfLines={2}>to {to}</Text> : null}
        </View>
        <Press
          onPress={pin.onToggle}
          accessibilityRole="button"
          accessibilityLabel={`Bus ${spoken}. ${pin.on ? 'Unpin' : 'Pin to top'}`}
          style={styles.pin}
        >
          <Pop on={pin.on}><PinIcon color={pin.on ? p.ink : p.mute} filled={pin.on} /></Pop>
        </Press>
        {noTimes ? rideButton : <BusTimes row={row} now={now} stale={stale} />}
      </View>
      {noTimes ? null : rideButton}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { marginHorizontal: 20, paddingTop: 14, paddingBottom: 6, borderBottomWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  number: { width: 66, alignItems: 'flex-start', gap: 4 },
  to: { fontSize: 13, lineHeight: 16 },
  pin: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ride: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 38 },
  // In place of the times, at the end of the row.
  rideAlone: { flex: 1, flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', gap: 1 },
  rideText: { fontSize: 16, fontWeight: '600' },
  first: { fontSize: 16 },
});
