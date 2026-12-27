import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatKm, nearestStops, stops, type Point } from '@transport/shared';
import { useAddress } from '../hooks/useAddress';
import { useNow } from '../hooks/useNow';
import { usePalette } from '../hooks/usePalette';
import { useTripLocation } from '../hooks/useTripLocation';
import { lastUsedFix } from '../lib/deviceLocation';
import { agoLabel, apartLabel, sureness, withinLabel, type UsedFix } from '../lib/locationCheck';
import { Drawer } from './ui/Drawer';
import { LoadingLine } from './ui/Loading';
import { Text } from './ui/Text';

/** Where the phone says it is, live, beside what the app last went by: tells a lost phone from a fault in the app. */
export function LocationCheck({ onClose }: { onClose(): void }) {
  const p = usePalette();
  const { state, fix } = useTripLocation(true);
  const now = useNow();
  // As it was on opening, so that checking does not change what is checked.
  const [used] = useState(lastUsedFix);
  return (
    <Drawer
      name="location check"
      onClose={onClose}
      top={
        <View style={styles.page}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Location check</Text>
          <View>
            <Text style={[styles.what, { color: p.mute }]}>Your phone, right now</Text>
            {fix ? (
              <>
                <Place fix={fix} now={now} />
                <Text style={[styles.soft, styles.gap, { color: p.ink }]}>{sureness(fix.accuracy)}</Text>
              </>
            ) : <LoadingLine text="Checking" style={styles.wait} />}
            {state === 'imprecise' ? <Text style={[styles.soft, { color: p.ink }]}>Precise Location is off in your phone&apos;s Settings.</Text> : null}
          </View>
          <View style={[styles.rule, { backgroundColor: p.line }]} />
          <View>
            <Text style={[styles.what, { color: p.mute }]}>What this app last used</Text>
            {used ? (
              <>
                <Place fix={used} now={now} />
                {fix ? <Text style={[styles.soft, styles.gap, { color: p.ink }]}>The two are {apartLabel(fix, used)}.</Text> : null}
              </>
            ) : <Text style={[styles.soft, { color: p.ink }]}>Nothing yet. Open Home first, then come back.</Text>}
          </View>
        </View>
      }
    />
  );
}

function Place({ fix, now }: { fix: UsedFix; now: number }) {
  const p = usePalette();
  const at: Point = { lat: fix.lat, lng: fix.lng };
  const address = useAddress(at);
  const [stop] = nearestStops(stops, at, 1);
  return (
    <View>
      <Text style={[styles.within, { color: p.ink }]}>
        {withinLabel(fix.accuracy)}<Text style={[styles.soft, { color: p.mute }]}>  {agoLabel(fix.at, now)}</Text>
      </Text>
      {address ? <Text style={[styles.soft, { color: p.mute }]}>{address}</Text> : null}
      {stop ? <Text style={[styles.soft, { color: p.mute }]}>{stop.name}, {formatKm(stop.km)} away</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, paddingBottom: 6 },
  title: { fontSize: 26, lineHeight: 31, fontWeight: '700' },
  what: { marginBottom: 2, fontSize: 16, fontWeight: '600' },
  within: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  soft: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  gap: { marginTop: 6 },
  wait: { minHeight: 72 },
  rule: { height: 1, marginHorizontal: -20 },
});
