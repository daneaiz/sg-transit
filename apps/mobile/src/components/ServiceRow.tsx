import { StyleSheet, View } from 'react-native';
import { POINTS, etaLabel, type ServiceRow as Row } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { lightApp } from '../lib/flavour';
import { tick } from '../lib/haptics';
import { BusTimes } from './BusTimes';
import { Pop } from './ui/Appear';
import { PinIcon } from './ui/Icons';
import { Plate } from './ui/Plate';
import { Press } from './ui/Press';
import { SaveButton } from './ui/SaveButton';
import { Text } from './ui/Text';

type Switch = { on: boolean; onToggle(): void };

type Props = {
  row: Row;
  now: number;
  stale: boolean;
  /** Times are missing at this stop, so they are left out. */
  noTimes?: boolean;
  /** Where the bus is going, when known. */
  to?: string;
  pin: Switch;
  /** Not given for a bus that ends here, as there is no ride to save. */
  save?: Switch;
  /** Offers to ride the service. */
  ride?: { isNew: boolean; onPress(): void };
};

/** One service at a stop: its number and where it goes, a pin and a bookmark, then its next buses. A tap offers the ride. */
export function ServiceRow({ row, now, stale, noTimes, to, pin, save, ride }: Props) {
  const p = usePalette();
  const due = row.operating && row.next.some((b) => etaLabel(b.eta, now) !== null);
  const spoken = `${row.service}${to ? ` to ${to}` : ''}`;
  const isNew = !lightApp && !!ride?.isNew;
  const name = (
    <View style={styles.head}>
      <View style={styles.number}><Plate label={row.service} faint={!due && !noTimes} /></View>
      <View style={styles.words}>
        {to ? <Text style={[styles.to, { color: p.ink }]} numberOfLines={2}>To {to}</Text> : null}
        {isNew ? <Text style={[styles.first, { color: p.mute }]}>+{POINTS.firstRide} XP first ride</Text> : null}
      </View>
    </View>
  );
  const times = noTimes ? null : <BusTimes row={row} now={now} stale={stale} />;
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: p.line }}>
      {ride ? (
        <Press
          onPress={ride.onPress}
          accessibilityRole="button"
          accessibilityLabel={`Bus ${spoken}. Ride this bus${isNew ? `, first ride earns ${POINTS.firstRide} XP` : ''}`}
          style={styles.row}
        >
          {name}
          {times}
        </Press>
      ) : <View style={styles.row}>{name}{times}</View>}
      {/* Beside the row and not in it, so a tap on one never opens the ride. */}
      <View style={styles.buttons}>
        <Press
          onPress={() => {
            tick();
            pin.onToggle();
          }}
          accessibilityRole="button"
          accessibilityLabel={`${pin.on ? 'Unpin' : 'Pin'} bus ${spoken}`}
          style={styles.pin}
        >
          <Pop on={pin.on}><PinIcon big color={pin.on ? p.ink : p.mute} filled={pin.on} /></Pop>
        </Press>
        {save ? <SaveButton small name={`bus ${spoken}`} on={save.on} onPress={save.onToggle} /> : <View style={styles.noSave} />}
      </View>
    </View>
  );
}

const BUTTON = 44;
/** The bookmark's own margin, which lines it up with the edge of the page. */
const OUT = 9;

const styles = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 13 },
  // Keeps clear of the two buttons.
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 40, paddingRight: 2 * BUTTON - OUT },
  number: { minWidth: 68, paddingRight: 10, alignItems: 'flex-start' },
  words: { flex: 1 },
  to: { fontSize: 17, lineHeight: 21, fontWeight: '600' },
  first: { fontSize: 14, lineHeight: 18 },
  buttons: { position: 'absolute', top: 10, right: 20, flexDirection: 'row' },
  pin: { width: BUTTON, height: BUTTON, alignItems: 'center', justifyContent: 'center' },
  noSave: { width: BUTTON - OUT },
});
