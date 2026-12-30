import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { savedGates } from '../hooks/useGates';
import { eraseKept, useKept } from '../hooks/useKept';
import { usePalette } from '../hooks/usePalette';
import { questStore, useQuest } from '../hooks/useQuest';
import { useSavedList } from '../hooks/useSaved';
import { changeSettings, useMode, useSettings } from '../hooks/useSettings';
import { useTripLocation } from '../hooks/useTripLocation';
import { toEdges } from '../lib/edges';
import { lightApp } from '../lib/flavour';
import { goBack } from '../lib/goBack';
import { tick } from '../lib/haptics';
import { keptText } from '../lib/kept';
import { soundsSummary } from '../lib/loudness';
import { openSettings } from '../lib/openSettings';
import { replayPack, replayWelcome } from '../lib/replay';
import { losses } from '../lib/settingsView';
import { LocationCheck } from './LocationCheck';
import { LookPicker } from './LookPicker';
import { Appear } from './ui/Appear';
import { BackLink } from './ui/Button';
import { Confirm, DANGER } from './ui/Confirm';
import { Drawer } from './ui/Drawer';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';
import { PageTop } from './ui/PageTop';
import { Text } from './ui/Text';
import { Toggle } from './ui/Toggle';

const LOCATION = {
  unknown: '', ask: 'Not asked yet', denied: 'Off', imprecise: 'Approximate only', granted: 'While using the app',
} as const;

export function SettingsScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { look, vibration, sounds } = useSettings();
  const { state, request } = useTripLocation(false);
  const [open, setOpen] = useState<'credits' | 'erase' | 'location' | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const { collection } = useQuest();
  const gates = useSavedList(savedGates).items.length;

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {lightApp ? <PageTop title="Settings" back="Explore" onBack={goBack} /> : (
        <View style={styles.side}><BackLink label="Me" onPress={goBack} /></View>
      )}
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 24 }]}>
        {lightApp ? null : <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Settings</Text>}

        <Text style={[styles.name, styles.look, { color: p.ink }]}>Look</Text>
        <LookPicker look={look} onChange={(next) => { tick(); changeSettings({ look: next }); }} />

        <View style={styles.rows}>
          <Row name="Sounds" value={soundsSummary(sounds)} onPress={() => router.push('/sounds')} />
          <SwitchRow
            name="Vibration"
            on={vibration}
            onChange={(on) => {
              changeSettings({ vibration: on });
              if (on) tick();
            }}
          />
          <Row name="Location" value={LOCATION[state]} onPress={() => (state === 'ask' ? void request() : openSettings())} />
          {!lightApp && (state === 'granted' || state === 'imprecise') ? (
            <Row name="Location check" value="How sure is it?" onPress={() => setOpen('location')} />
          ) : null}
          <Row name="Saved shortcuts" value={gates > 0 ? String(gates) : 'None yet'} onPress={() => router.push('/gates')} />
          <Row name="Map and bus data" value="Credits" onPress={() => setOpen('credits')} />
          {collection.badges.length > 0 ? (
            <Row
              name="Open a sticker pack"
              value="Just for fun"
              onPress={() => {
                // On Home already as this screen leaves.
                replayPack();
                goBack();
              }}
            />
          ) : null}
          {lightApp ? null : (
            <Row
              name="Show the welcome again"
              value="Meet Nyala"
              onPress={() => {
                // On Home already as this screen leaves.
                replayWelcome();
                goBack();
              }}
            />
          )}
        </View>
        {lightApp ? <LightStartOver onAsk={() => setOpen('erase')} /> : <StartOver onAsk={() => setOpen('erase')} />}

        <Text style={[styles.foot, { color: p.mute }]}>
          Version {Constants.expoConfig?.version ?? '1.0.0'}{'\n'}{lightApp ? 'Everything you save stays on this phone.' : 'Your XP, stickers and trips live on this phone only.'}
        </Text>
      </ScrollView>
      {open === 'credits' ? <Credits onClose={close} /> : null}
      {open === 'location' ? <LocationCheck onClose={close} /> : null}
      {open === 'erase' ? (lightApp ? <LightErase onClose={close} /> : <Erase onClose={close} />) : null}
    </View>
  );
}

function SwitchRow({ name, on, onChange }: { name: string; on: boolean; onChange(on: boolean): void }) {
  const p = usePalette();
  return (
    <View style={[styles.row, { borderBottomColor: p.line }]}>
      <Text style={[styles.name, styles.fill, { color: p.ink }]}>{name}</Text>
      <Toggle label={name} on={on} onChange={onChange} />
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

/** Leads to erasing everything, while there is something to erase. */
function StartOver({ onAsk }: { onAsk(): void }) {
  const { ready, collection } = useQuest();
  return ready ? <Over any={losses(collection) !== null} none="No progress to erase yet." onAsk={onAsk} /> : null;
}

/** The same for what is saved, which is all that the light app keeps. */
function LightStartOver({ onAsk }: { onAsk(): void }) {
  const kept = useKept();
  return kept ? <Over any={keptText(kept) !== null} none="Nothing saved yet, so nothing to erase." onAsk={onAsk} /> : null;
}

function Over({ any, none, onAsk }: { any: boolean; none: string; onAsk(): void }) {
  const p = usePalette();
  const mode = useMode();
  const [had, setHad] = useState(false);
  if (any && !had) setHad(true);
  if (!any) {
    return (
      <Appear key="none">
        <Text accessibilityLiveRegion="polite" style={[styles.empty, { color: p.mute }]}>
          {had ? 'All erased. Fresh start 🌱' : none}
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
  return (
    <EraseDrawer
      lost={losses(questStore.getCollection())}
      title="Erase your progress?"
      stays=" Your saved stops stay."
      stay="Keep my progress"
      failure="That didn’t work, so nothing was erased. Finish any trip under way, then try again."
      onErase={async () => {
        const done = await questStore.erase();
        // From the first sticker again, so what was taken off Home has its turn again too.
        if (done) changeSettings({ hiddenGoals: [] });
        return done;
      }}
      onClose={onClose}
    />
  );
}

function LightErase({ onClose }: { onClose(): void }) {
  const kept = useKept();
  return (
    <EraseDrawer
      lost={kept && keptText(kept)}
      title="Erase everything you saved?"
      stay="Keep it all"
      failure="Some of it couldn’t be erased. Try again."
      onErase={eraseKept}
      onClose={onClose}
    />
  );
}

function EraseDrawer({ lost: now, title, stays = '', stay, failure, onErase, onClose }: {
  /** What goes. */
  lost: string | null; title: string; /** What does not. */ stays?: string; stay: string; failure: string;
  /** False when it did not work. */
  onErase(): Promise<boolean>; onClose(): void;
}) {
  const mode = useMode();
  // As it was when asked, so the words hold still while the drawer leaves.
  const [lost] = useState(now);
  const [closing, setClosing] = useState(false);
  const [failed, setFailed] = useState(false);
  const erase = async () => {
    if (await onErase()) setClosing(true);
    else setFailed(true);
  };
  return (
    <Confirm
      name="start over"
      title={title}
      body={`This removes your ${lost} from this phone for good.${stays}`}
      stay={stay}
      go="Erase everything"
      closing={closing}
      onStay={() => setClosing(true)}
      onGo={() => void erase()}
      onClose={onClose}
    >
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.failed, { color: DANGER[mode] }]}>
          {failure}
        </Text>
      ) : null}
    </Confirm>
  );
}

/** Whose data it is, each name leading to its own page: the maps only have room for the names. */
const CREDITS: { what: string; who: [name: string, url: string][] }[] = [
  {
    what: 'Maps and malls',
    who: [
      ['OpenFreeMap', 'https://openfreemap.org'],
      ['OpenMapTiles', 'https://openmaptiles.org'],
      ['OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
    ],
  },
  { what: 'Stations, places and trip planning', who: [['OneMap, Singapore Land Authority', 'https://www.onemap.gov.sg']] },
  { what: 'Station exits', who: [['Land Transport Authority, data.gov.sg', 'https://data.gov.sg/datasets/d_b39d3a0871985372d7e1637193335da5/view']] },
  { what: 'Hawker centres', who: [['National Environment Agency, data.gov.sg', 'https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view']] },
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
  look: { marginTop: 20, marginBottom: 14 },
  name: { fontSize: 17, fontWeight: '600' },
  value: { flexShrink: 1, fontSize: 16 },
  rows: { marginTop: 18 },
  row: { ...toEdges, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingVertical: 8, borderBottomWidth: 1 },
  over: { alignSelf: 'flex-start', minHeight: 58, justifyContent: 'center' },
  empty: { paddingVertical: 18, fontSize: 16 },
  foot: { marginTop: 'auto', paddingTop: 28, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  ask: { fontSize: 26, lineHeight: 31, fontWeight: '700' },
  failed: { marginTop: 10, fontSize: 17, lineHeight: 23, fontWeight: '600' },
  credits: { gap: 12, paddingBottom: 6 },
  link: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
