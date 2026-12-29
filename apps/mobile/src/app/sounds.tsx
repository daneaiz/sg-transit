import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoudnessPicker } from '../components/LoudnessPicker';
import { BackLink } from '../components/ui/Button';
import { Fold } from '../components/ui/Fold';
import { Text } from '../components/ui/Text';
import { usePalette } from '../hooks/usePalette';
import { changeSettings, useSettings } from '../hooks/useSettings';
import { goBack } from '../lib/goBack';
import { SOUND_LIST } from '../lib/loudness';
import { play } from '../lib/sounds';

/** Which sounds are on, and how loud each is. Each plays as it is set. */
export default function SoundsRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { sounds: on, loudness } = useSettings();
  const divider = { borderBottomColor: p.line };
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.side}><BackLink label="Settings" onPress={goBack} /></View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <View style={styles.side}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Sounds</Text>
          <Text style={[styles.lead, { color: p.mute }]}>
            Tap the bars to set how loud, and hear it. Quiet whenever your phone is on silent.
          </Text>
        </View>
        {SOUND_LIST.map(({ group, name, sample, sounds }) => (
          <View key={group}>
            <View style={[styles.row, styles.head, divider]}>
              <Text accessibilityRole="header" style={[styles.group, styles.fill, { color: p.ink }]}>{name}</Text>
              <Switch
                accessibilityLabel={`${name} sounds`}
                value={on[group]}
                onValueChange={(next) => {
                  changeSettings({ sounds: { ...on, [group]: next } });
                  if (next) play(sample);
                }}
                trackColor={{ true: p.button, false: p.line }}
                thumbColor={on[group] ? p.onButton : '#ffffff'}
                ios_backgroundColor={p.line}
              />
            </View>
            <Fold already={on[group]}>
              {on[group] ? (
                <View>
                  {sounds.map((s) => (
                    <View key={s.sound} style={[styles.row, divider]}>
                      <Text style={[styles.name, styles.fill, { color: p.ink }]}>{s.name}</Text>
                      <LoudnessPicker
                        name={s.name}
                        level={loudness[s.sound]}
                        onChange={(level) => {
                          changeSettings({ loudness: { ...loudness, [s.sound]: level } });
                          play(s.sound);
                        }}
                      />
                    </View>
                  ))}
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
  lead: { marginTop: 6, fontSize: 17, lineHeight: 23 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingHorizontal: 20, borderBottomWidth: 1 },
  head: { marginTop: 14 },
  group: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  name: { fontSize: 17, fontWeight: '500' },
});
