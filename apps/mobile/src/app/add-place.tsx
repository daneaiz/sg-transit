import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { Field, PlaceResults } from '../components/trip/Planner';
import { Toast } from '../components/trip/Toast';
import { BackLink } from '../components/ui/Button';
import { Icon } from '../components/ui/Icons';
import { Note } from '../components/ui/Note';
import { PageTop } from '../components/ui/PageTop';
import { Text } from '../components/ui/Text';
import { usePalette } from '../hooks/usePalette';
import { useToast } from '../hooks/useToast';
import { lightApp } from '../lib/flavour';
import { goBack } from '../lib/goBack';

/** Finds places to save, one after another. */
export default function AddPlaceRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const { toast, say, clear } = useToast();
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {lightApp ? <PageTop title="Add a place" back="Saved" onBack={goBack} /> : (
        <View style={styles.side}>
          <BackLink label="Saved" onPress={goBack} />
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Add a place</Text>
        </View>
      )}
      <View style={styles.side}>
        <View style={[styles.search, { backgroundColor: p.panel }]}>
          <Icon name="search" size={20} color={p.mute} />
          <Field label="Find a place" placeholder="Place or postal code" value={query} onChange={setQuery} autoFocus />
        </View>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {query.trim() ? <PlaceResults query={query} say={say} /> : <Note text="Hawker centre, beach, that one café. Type it, then tap the bookmark." />}
      </ScrollView>
      <Toast low inset={insets.bottom} toast={toast} onGone={clear} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  side: { paddingHorizontal: 20 },
  title: { marginTop: 4, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 6, paddingLeft: 16, borderRadius: theme.radius },
  list: { paddingTop: 6, paddingBottom: 90 },
});
