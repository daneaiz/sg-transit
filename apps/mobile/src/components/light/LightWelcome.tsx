import { useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../../hooks/usePalette';
import { useMode } from '../../hooks/useSettings';
import { useTripLocation } from '../../hooks/useTripLocation';
import { Button } from '../ui/Button';
import { BookmarkIcon, Icon, StopSignIcon } from '../ui/Icons';
import { Text } from '../ui/Text';
import { Nyala } from '../welcome/Nyala';

/** What the app does, on one page, the first time it is opened. Ends with the phone asking for its location, if the rider wants that. */
export function LightWelcome({ onDone }: { onDone(): void }) {
  const p = usePalette();
  const mode = useMode();
  const insets = useSafeAreaInsets();
  const { request } = useTripLocation(false);
  const asking = useRef(false);
  const allow = () => {
    if (asking.current) return;
    asking.current = true;
    // The phone asks only once: with an answer already given, this goes straight on.
    void request().then(onDone);
  };
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <ScrollView style={styles.fill} alwaysBounceVertical={false} contentContainerStyle={[styles.page, { paddingTop: insets.top + 60 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Your bus, sorted.</Text>
        <Text style={[styles.lead, { color: p.mute }]}>One quick question and you’re in.</Text>
        <View style={styles.points}>
          <Point icon={<StopSignIcon size={21} color={p.ink} />} title="Buses near you" text="Live times for the stops around you." />
          <Point icon={<Icon name="search" size={21} color={p.ink} />} title="Get anywhere" text="By bus, MRT and a bit of walking." />
          <Point icon={<BookmarkIcon size={21} color={p.ink} />} title="Keep your usuals" text="Save stops, buses, trips and places." />
        </View>
        <View style={styles.cat}><Nyala size={75} mood="up" dark={mode === 'dark'} /></View>
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Text style={[styles.why, { color: p.mute }]}>Your location finds the stops near you.</Text>
        <Button label="Use my location" onPress={allow} />
        <Button plain label="Not now" onPress={onDone} />
      </View>
    </View>
  );
}

function Point({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  const p = usePalette();
  return (
    <View style={styles.point}>
      <View style={[styles.round, { backgroundColor: p.panel }]}>{icon}</View>
      <View style={styles.fill}>
        <Text style={[styles.name, { color: p.ink }]}>{title}</Text>
        <Text style={[styles.text, { color: p.mute }]}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingHorizontal: 28, paddingBottom: 24 },
  title: { fontSize: 36, lineHeight: 40, fontWeight: '700' },
  lead: { marginTop: 10, fontSize: 18, lineHeight: 24 },
  points: { gap: 26, marginTop: 40 },
  point: { flexDirection: 'row', gap: 16 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 18, lineHeight: 23, fontWeight: '600' },
  text: { marginTop: 2, fontSize: 16, lineHeight: 21 },
  // At the foot of the page, or below the words where those take all of it.
  cat: { marginTop: 'auto', paddingTop: 24, alignSelf: 'flex-end' },
  actions: { paddingHorizontal: 20, paddingTop: 14 },
  why: { marginBottom: 14, fontSize: 15, lineHeight: 20, textAlign: 'center' },
});
