import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useAddress } from '../hooks/useAddress';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { usePalette } from '../hooks/usePalette';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useRough } from '../hooks/useRough';
import { isRough } from '../lib/locationCheck';
import { getStopsView, onStopsView, swapStopsView, type StopsView } from '../lib/stopsView';
import { AlertBanner } from './AlertBanner';
import { NoticeBanner } from './NoticeBanner';
import { NearbyStops } from './StopSections';
import { StopsOnMap } from './StopsOnMap';
import { Appear } from './ui/Appear';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

/** The stops nearby, listed or on the map, and the way to find any other. */
export function ExplorePanel({ onSample }: { /** Starts the sample trip. */ onSample(): void }) {
  const p = usePalette();
  const { device, locate, state, request } = useDeviceLocation();
  // The Explore tab swaps it too, when tapped again.
  const view = useSyncExternalStore(onStopsView, getStopsView, getStopsView);
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate(true);
  });
  // Too far out to name a building: only the road.
  const rough = useRough(!!device && isRough(device.accuracy)) !== 'sure';
  const address = useAddress(device, rough);
  const place = device && address ? `${rough ? 'Somewhere near' : 'Near'} ${address}` : 'Bus stops and times';
  const other: StopsView = view === 'map' ? 'nearby' : 'map';
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={[styles.top, { borderBottomColor: p.line }]}>
        <View style={styles.fill}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Explore</Text>
          <Appear key={place} from={0}><Text style={[styles.place, { color: p.mute }]} numberOfLines={1}>{place}</Text></Appear>
        </View>
        <Press
          onPress={() => router.push('/find-stop')}
          accessibilityRole="button"
          accessibilityLabel="Find a bus stop"
          style={[styles.round, { backgroundColor: p.panel }]}
        >
          <Icon name="search" size={21} color={p.ink} />
        </Press>
        {/* Shows the view it leads to, like the button on the ride's map. */}
        <Press
          onPress={swapStopsView}
          accessibilityRole="button"
          accessibilityLabel={other === 'map' ? 'Show the map' : 'Show the list'}
          style={[styles.round, { backgroundColor: p.panel }]}
        >
          <Appear key={other} from={0}><Icon name={other === 'map' ? 'map' : 'list'} size={21} color={p.ink} /></Appear>
        </Press>
      </View>
      {/* Only the chosen view is mounted, so the other stops polling. */}
      <Appear key={view} from={0} style={styles.fill}>
        {view === 'map' ? (
          <>
            <AlertBanner style={styles.alert} />
            <NoticeBanner style={[styles.alert, styles.overMap]} />
            <StopsOnMap from={device} location={state} onLocate={() => locate(true)} refreshToken={token} />
          </>
        ) : (
          <ScrollView style={styles.fill} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
            <AlertBanner style={styles.alert} />
            <NoticeBanner style={styles.alert} />
            <NearbyStops from={device} location={state} onAllow={() => void request()} refreshToken={token} />
            <Press onPress={onSample} accessibilityRole="button" style={styles.sample}>
              <Text style={[styles.sampleText, { color: p.ink }]}>Try a sample trip</Text>
              <Text style={{ color: p.mute, fontSize: 15 }}>A pretend 2-minute ride. No XP, no traffic jams.</Text>
            </Press>
          </ScrollView>
        )}
      </Appear>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  place: { fontSize: 16, lineHeight: 21 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  alert: { marginHorizontal: 20, marginTop: 10 },
  overMap: { marginBottom: 10 },
  sample: { marginHorizontal: 20, paddingVertical: 18, gap: 2 },
  sampleText: { fontSize: 17, fontWeight: '600' },
});
