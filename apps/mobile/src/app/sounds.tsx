import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoudnessPicker } from '../components/LoudnessPicker';
import { BackLink } from '../components/ui/Button';
import { Fold } from '../components/ui/Fold';
import { PageTop } from '../components/ui/PageTop';
import { Text } from '../components/ui/Text';
import { Toggle } from '../components/ui/Toggle';
import { usePalette } from '../hooks/usePalette';
import { changeSettings, useSettings } from '../hooks/useSettings';
import { lightApp } from '../lib/flavour';
import { goBack } from '../lib/goBack';
import { SHOWN_SOUNDS } from '../lib/loudness';
import { play } from '../lib/sounds';

/** Which groups of sounds are on, and how loud each is. Each plays a sample as it is set. */
export default function SoundsRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { sounds: on, loudness } = useSettings();
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {lightApp ? <PageTop title="Sounds" back="Settings" onBack={goBack} /> : (
        <View style={styles.side}><BackLink label="Settings" onPress={goBack} /></View>
      )}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={styles.side}>
          {lightApp ? null : <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Sounds</Text>}
          <Text style={[styles.lead, { color: p.mute }]}>
            Tap the bars to set how loud, and hear it. Quiet whenever your phone is on silent.
          </Text>
        </View>
        {SHOWN_SOUNDS.map(({ group, name, about, sample }) => (
          <View key={group} style={[styles.group, { borderBottomColor: p.line }]}>
            <View style={styles.row}>
              <View style={styles.fill}>
                <Text accessibilityRole="header" style={[styles.name, { color: p.ink }]}>{name}</Text>
                <Text style={[styles.about, { color: p.mute }]}>{about}</Text>
              </View>
              <Toggle
                label={`${name} sounds, ${about}`}
                on={on[group]}
                onChange={(next) => {
                  changeSettings({ sounds: { ...on, [group]: next } });
                  if (next) play(sample);
                }}
              />
            </View>
            <Fold already={on[group]}>
              {on[group] ? (
                <View style={styles.row}>
                  <Text style={[styles.loud, styles.fill, { color: p.ink }]}>Loudness</Text>
                  <LoudnessPicker
                    name={name}
                    level={loudness[group]}
                    onChange={(level) => {
                      changeSettings({ loudness: { ...loudness, [group]: level } });
                      play(sample);
                    }}
                  />
                </View>
              ) : null}
            </Fold>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  side: { paddingHorizontal: 20 },
  title: { marginTop: 8, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  lead: { marginTop: 6, marginBottom: 8, fontSize: 17, lineHeight: 23 },
  group: { paddingVertical: 10, borderBottomWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 20 },
  name: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  about: { fontSize: 15, lineHeight: 20 },
  loud: { fontSize: 17, fontWeight: '500' },
});
