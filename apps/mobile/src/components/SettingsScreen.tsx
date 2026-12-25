import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Linking, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../hooks/usePalette';
import { questStore, useQuest } from '../hooks/useQuest';
import { changeSettings, useMode, useSettings } from '../hooks/useSettings';
import { useTripLocation } from '../hooks/useTripLocation';
import { goBack } from '../lib/goBack';
import { tick } from '../lib/haptics';
import { MOVE_MS, SETTLE } from '../lib/motion';
import { openSettings } from '../lib/openSettings';
import type { Look } from '../lib/settings';
import { losses } from '../lib/settingsView';
import { Appear } from './ui/Appear';
import { BackLink, Button } from './ui/Button';
import { Drawer } from './ui/Drawer';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

const LOCATION = {
  unknown: '', ask: 'Not asked yet', denied: 'Off', imprecise: 'Approximate only', granted: 'While using the app',
} as const;

/** theme.alert is too faint for words, so each mode has its own red. */
const DANGER = { light: '#c2321f', dark: '#ff8a78' };

export function SettingsScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { look, vibration } = useSettings();
  const { state, request } = useTripLocation(false);
  const [open, setOpen] = useState<'credits' | 'erase' | null>(null);
  const close = useCallback(() => setOpen(null), []);

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.side}><BackLink label="Me" onPress={goBack} /></View>
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Settings</Text>

        <Text style={[styles.name, styles.look, { color: p.ink }]}>Look</Text>
        <LookPicker look={look} onChange={(next) => { tick(); changeSettings({ look: next }); }} />

        <View style={styles.rows}>
          <View style={[styles.row, { borderBottomColor: p.line }]}>
            <Text style={[styles.name, styles.fill, { color: p.ink }]}>Vibration</Text>
            <Switch
              accessibilityLabel="Vibration"
              value={vibration}
              onValueChange={(on) => {
                changeSettings({ vibration: on });
                if (on) tick();
              }}
              trackColor={{ true: p.button, false: p.line }}
              thumbColor={vibration ? p.onButton : '#ffffff'}
              ios_backgroundColor={p.line}
            />
          </View>
          <Row name="Location" value={LOCATION[state]} onPress={() => (state === 'ask' ? void request() : openSettings())} />
          <Row name="Map and bus data" value="Credits" onPress={() => setOpen('credits')} />
        </View>
        <StartOver onAsk={() => setOpen('erase')} />

        <Text style={[styles.foot, { color: p.mute }]}>
          Version {Constants.expoConfig?.version ?? '1.0.0'}{'\n'}Your XP, badges and trips live on this phone only.
        </Text>
      </ScrollView>
      {open === 'credits' ? <Credits onClose={close} /> : null}
      {open === 'erase' ? <Erase onClose={close} /> : null}
    </View>
  );
}

function Row({ name, value, onPress }: { name: string; value: string; onPress(): void }) {
  const p = usePalette();
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${name}, ${value}` : name}
      style={[styles.row, { borderBottomColor: p.line }]}
    >
      <Text style={[styles.name, styles.fill, { color: p.ink }]}>{name}</Text>
      <Text style={[styles.value, { color: p.mute }]}>{value}</Text>
      <Icon name="chevron-right" size={20} color={p.mute} />
    </Press>
  );
}

const LOOKS: { key: Look; label: string }[] = [
  { key: 'phone', label: 'Same as phone' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' },
];

/** One of three, marked by a pill that slides to it. */
function LookPicker({ look, onChange }: { look: Look; onChange(look: Look): void }) {
  const p = usePalette();
  const still = useReducedMotion();
  const [width, setWidth] = useState(0);
  const at = LOOKS.findIndex((l) => l.key === look);
  const [place] = useState(() => new Animated.Value(at));
  useEffect(() => {
    const run = Animated.timing(place, { toValue: at, duration: still ? 0 : MOVE_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [at, place, still]);
  const one = width / LOOKS.length;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Look" style={[styles.picker, { backgroundColor: p.panel }]}>
      <View style={styles.choices} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Animated.View
          style={[
            styles.pill,
            { width: one, backgroundColor: p.button, transform: [{ translateX: Animated.multiply(place, one) }] },
          ]}
        />
        {LOOKS.map(({ key, label }) => (
          <Press
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: key === look }}
            style={styles.choice}
          >
            <Text numberOfLines={1} style={[styles.choiceText, { color: key === look ? p.onButton : p.ink }]}>{label}</Text>
          </Press>
        ))}
      </View>
    </View>
  );
}

/** Leads to erasing everything, while there is something to erase. */
function StartOver({ onAsk }: { onAsk(): void }) {
  const p = usePalette();
  const mode = useMode();
  const { ready, collection: c } = useQuest();
  const [had, setHad] = useState(false);
  const any = losses(c) !== null;
  if (any && !had) setHad(true);
  if (!ready) return null;
  if (!any) {
    return (
      <Appear key="none">
        <Text accessibilityLiveRegion="polite" style={[styles.empty, { color: p.mute }]}>
          {had ? 'All erased. Fresh start 🌱' : 'No progress to erase yet.'}
        </Text>
      </Appear>
    );
  }
  return (
    <Press onPress={onAsk} accessibilityRole="button" style={styles.over}>
      <Text style={[styles.name, { color: DANGER[mode] }]}>Start over</Text>
    </Press>
  );
}

function Erase({ onClose }: { onClose(): void }) {
  const p = usePalette();
  const mode = useMode();
  // As it was when asked, so the words hold still while the drawer leaves.
  const [lost] = useState(() => losses(questStore.getCollection()));
  const [closing, setClosing] = useState(false);
  const [failed, setFailed] = useState(false);
  const erase = async () => {
    if (await questStore.erase()) setClosing(true);
    else setFailed(true);
  };
  return (
    <Drawer
      name="start over"
      closing={closing}
      onClose={onClose}
      top={
        <View>
          <Text accessibilityRole="header" style={[styles.ask, { color: p.ink }]}>Erase your progress?</Text>
          <Text style={[styles.body, { color: p.mute }]}>
            This removes your {lost} from this phone for good. Your saved stops stay.
          </Text>
          {failed ? (
            <Text accessibilityLiveRegion="polite" style={[styles.body, styles.failed, { color: DANGER[mode] }]}>
              That didn’t work, so nothing was erased. Finish any trip under way, then try again.
            </Text>
          ) : null}
        </View>
      }
    >
      <View style={styles.actions}>
        <Button label="Keep my progress" onPress={() => setClosing(true)} />
        <Press onPress={() => void erase()} disabled={closing} accessibilityRole="button" style={styles.erase}>
          <Text style={[styles.name, { color: DANGER[mode] }]}>Erase everything</Text>
        </Press>
      </View>
    </Drawer>
  );
}

/** Whose data it is, each name leading to its own page: the maps only have room for the names. */
const CREDITS: { what: string; who: [name: string, url: string][] }[] = [
  {
    what: 'Home and trip maps',
    who: [
      ['OpenFreeMap', 'https://openfreemap.org'],
      ['OpenMapTiles', 'https://openmaptiles.org'],
      ['OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
    ],
  },
  { what: 'Stop maps, places and trip planning', who: [['OneMap, Singapore Land Authority', 'https://www.onemap.gov.sg']] },
  { what: 'Bus times, bus stops and train alerts', who: [['LTA DataMall, Land Transport Authority', 'https://datamall.lta.gov.sg']] },
];

function Credits({ onClose }: { onClose(): void }) {
  const p = usePalette();
  return (
    <Drawer
      name="credits"
      onClose={onClose}
      top={
        <View style={styles.credits}>
          <Text accessibilityRole="header" style={[styles.ask, { color: p.ink }]}>Map and bus data</Text>
          {CREDITS.map(({ what, who }) => (
            <View key={what}>
              <Text style={[styles.name, { color: p.ink }]}>{what}</Text>
              {who.map(([name, url]) => (
                <Press key={url} onPress={() => void Linking.openURL(url)} accessibilityRole="link" style={styles.link}>
                  <Text style={[styles.value, styles.linkText, { color: p.mute }]}>{name}</Text>
                </Press>
              ))}
            </View>
          ))}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  side: { paddingHorizontal: 20 },
  page: { flexGrow: 1, paddingHorizontal: 20 },
  title: { marginTop: 8, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  look: { marginTop: 20, marginBottom: 10 },
  name: { fontSize: 17, fontWeight: '600' },
  value: { flexShrink: 1, fontSize: 16 },
  picker: { padding: 2, borderRadius: 24 },
  choices: { flexDirection: 'row' },
  pill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 22 },
  choice: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  choiceText: { fontSize: 15, fontWeight: '600' },
  rows: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingVertical: 8, borderBottomWidth: 1 },
  over: { alignSelf: 'flex-start', minHeight: 58, justifyContent: 'center' },
  empty: { paddingVertical: 18, fontSize: 16 },
  foot: { marginTop: 'auto', paddingTop: 28, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  ask: { fontSize: 26, lineHeight: 31, fontWeight: '700' },
  body: { marginTop: 10, fontSize: 17, lineHeight: 23 },
  failed: { fontWeight: '600' },
  actions: { paddingHorizontal: 20, paddingTop: 6 },
  erase: { minHeight: 52, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  credits: { gap: 12, paddingBottom: 6 },
  link: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
