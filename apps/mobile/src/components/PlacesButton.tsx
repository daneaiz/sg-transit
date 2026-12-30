import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../hooks/usePalette';
import { lightApp } from '../lib/flavour';
import { Appear } from './ui/Appear';
import { FootFade } from './ui/FootFade';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

const TALL = 48;
/** To the bottom of the screen, on a phone without a bar there and on one with. */
const GAP = { least: 16, overBar: 4 };
/** The light app has a bar across the foot of the screen instead, this tall over what the phone keeps there. */
const BAR = 56;

/** How far up from the bottom of the screen the button reaches. */
export function usePlacesButtonReach() {
  const { bottom } = useSafeAreaInsets();
  return lightApp ? bottom + BAR : Math.max(bottom + GAP.overBar, GAP.least) + TALL;
}

/** Opens the full map of a stop, with the stations, malls and food along its buses. Lies over the foot of the stop's screen. */
export function PlacesButton({ stop }: { stop: string }) {
  const p = usePalette();
  const reach = usePlacesButtonReach();
  const press = {
    onPress: () => router.push({ pathname: '/stop-map/[code]', params: { code: stop } }),
    accessibilityRole: 'button',
    accessibilityLabel: 'See where these buses take you. MRT, malls and food, on a map',
  } as const;
  const inside = (
    <>
      <Icon name="map" size={20} color={p.onButton} />
      <Text style={[styles.label, { color: p.onButton }]} numberOfLines={1}>See where these buses take you</Text>
    </>
  );
  if (lightApp) {
    return (
      <Appear from={0} style={styles.foot}>
        <Press {...press} style={[styles.bar, { height: reach, paddingBottom: reach - BAR, backgroundColor: p.button }]}>{inside}</Press>
      </Appear>
    );
  }
  return (
    <Appear pointerEvents="box-none" style={[styles.foot, styles.floating, { height: reach + 28 }]}>
      <FootFade tall={reach + 28} />
      <Press sinks {...press} style={[styles.button, { backgroundColor: p.button }]}>{inside}</Press>
      <View pointerEvents="none" style={{ height: reach - TALL }} />
    </Appear>
  );
}

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  floating: { alignItems: 'center', justifyContent: 'flex-end' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 20 },
  button: { height: TALL, maxWidth: '90%', flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 18, paddingRight: 22, borderRadius: TALL / 2 },
  label: { flexShrink: 1, fontSize: 17, fontWeight: '600' },
});
