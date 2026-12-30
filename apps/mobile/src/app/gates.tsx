import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Gate } from '@transport/shared';
import { Toast } from '../components/trip/Toast';
import { BackLink, Button } from '../components/ui/Button';
import { GlideList } from '../components/ui/GlideList';
import { ShortcutIcon } from '../components/ui/Icons';
import { Note } from '../components/ui/Note';
import { PageTop } from '../components/ui/PageTop';
import { Press } from '../components/ui/Press';
import { Text } from '../components/ui/Text';
import { savedGates } from '../hooks/useGates';
import { usePalette } from '../hooks/usePalette';
import { useSavedList } from '../hooks/useSaved';
import { useToast } from '../hooks/useToast';
import { inExpoGo } from '../lib/expoGo';
import { lightApp } from '../lib/flavour';
import { gateKey, gateTitle } from '../lib/gates';
import { goBack } from '../lib/goBack';
import { restored } from '../lib/savedThings';

/** The shortcuts saved, to take out or add to. */
export default function GatesRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { items, ready } = useSavedList(savedGates);
  const { toast, say, clear } = useToast();
  const rows = useMemo(() => items.map((gate) => ({ key: gateKey(gate), gate })), [items]);
  const remove = async (gate: Gate) => {
    const index = items.indexOf(gate);
    if (await savedGates.update((l) => l.filter((g) => gateKey(g) !== gateKey(gate)))) {
      say('Shortcut removed', () => void savedGates.update((l) => restored(l, gate, index, gateKey)));
    }
  };
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {lightApp ? <PageTop title="Saved shortcuts" back="Settings" onBack={goBack} /> : (
        <View style={styles.side}><BackLink label="Settings" onPress={goBack} /></View>
      )}
      <View style={styles.fill}>
        <ScrollView style={styles.fill} contentContainerStyle={styles.page}>
          <View style={styles.side}>
            {lightApp ? null : <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Saved shortcuts</Text>}
            <Text style={[styles.lead, { color: p.mute }]}>Trips that start or end near a shortcut use it when it’s quicker.</Text>
          </View>
          <GlideList
            items={rows}
            render={({ gate }) => <Row gate={gate} onRemove={() => void remove(gate)} />}
          />
          {ready && items.length === 0 ? (
            <Note boxed title="No shortcuts yet" text="Cut through the void deck? Slip out a side gate? Add the spot and skip the long way round." />
          ) : null}
          <Text style={[styles.side, styles.foot, { color: p.mute }]}>
            Your shortcuts stay on this phone. To plan a walk, we send only where the shortcut is and where you’re headed. Walking times by shortcut are our best guess.
          </Text>
        </ScrollView>
        <Toast low toast={toast} onGone={clear} />
      </View>
      {inExpoGo ? null : (
        <View style={[styles.side, styles.actions, { paddingBottom: insets.bottom + 10 }]}>
          <Button label="Add a shortcut" onPress={() => router.push('/add-gate')} />
        </View>
      )}
    </View>
  );
}

function Row({ gate, onRemove }: { gate: Gate; onRemove(): void }) {
  const p = usePalette();
  return (
    <View style={[styles.row, { borderBottomColor: p.line }]}>
      <ShortcutIcon size={24} color={p.ink} />
      <View style={styles.words}>
        <Text style={[styles.name, { color: p.ink }]}>{gateTitle(gate)}</Text>
        {gate.near ? <Text style={[styles.near, { color: p.mute }]}>Near {gate.near}</Text> : null}
      </View>
      <Press onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${gateTitle(gate)}`} style={styles.remove}>
        <Text style={[styles.removeText, { color: p.ink }]}>Remove</Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  side: { paddingHorizontal: 20 },
  page: { paddingBottom: 90 },
  title: { marginTop: 8, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  lead: { marginTop: 6, marginBottom: 14, fontSize: 17, lineHeight: 23 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  words: { flex: 1, gap: 1 },
  name: { fontSize: 17, fontWeight: '600' },
  near: { fontSize: 15 },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  removeText: { fontSize: 16, fontWeight: '600' },
  foot: { marginTop: 16, fontSize: 15, lineHeight: 21 },
  actions: { paddingTop: 10 },
});
