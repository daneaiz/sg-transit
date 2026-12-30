import { useRef, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PlaceResult } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { Reveal } from '../ui/Appear';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { TextInput } from '../ui/Text';

/** What to list for what was typed so far, which can be nothing. */
export type MapResults = (query: string, onPick: (pl: PlaceResult) => void) => ReactNode;

const TOP = 12;
const TALL = 48;
/** How far down the map the field reaches. */
export const SEARCH_REACH = TOP + TALL;

/** A field over the top of a map, to find a place rather than look for it. In use, its results cover the map. */
export function MapSearch({ open, onOpen, placeholder, results, onPick }: {
  open: boolean; onOpen(open: boolean): void; placeholder: string; results: MapResults; onPick(pl: PlaceResult): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const field = useRef<TextInputInstance>(null);
  const [query, setQuery] = useState('');
  const leave = () => {
    field.current?.blur();
    Keyboard.dismiss();
    setQuery('');
    onOpen(false);
  };
  return (
    <>
      <Reveal from={0} style={[StyleSheet.absoluteFill, { backgroundColor: p.bg }]}>
        {open ? (
          <ScrollView
            style={[styles.list, { marginTop: SEARCH_REACH + 6 }]}
            contentContainerStyle={{ paddingTop: 10, paddingBottom: insets.bottom + 24 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
          >
            {results(query, (pl) => {
              leave();
              onPick(pl);
            })}
          </ScrollView>
        ) : null}
      </Reveal>
      <View style={[styles.field, { backgroundColor: p.bg, boxShadow: `0 1px 0 ${p.edge}` }]}>
        <Reveal from={0} pointerEvents="none" style={StyleSheet.absoluteFill}>
          {open ? <View style={[styles.inUse, { backgroundColor: p.panel }]} /> : null}
        </Reveal>
        <Icon name="search" size={20} color={p.mute} />
        <TextInput
          ref={field}
          value={query}
          onChangeText={setQuery}
          onFocus={() => onOpen(true)}
          placeholder={placeholder}
          placeholderTextColor={p.mute}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel="Search the map"
          style={[styles.input, { color: p.ink }]}
        />
        <Reveal from={0}>
          {open ? (
            <Press onPress={leave} accessibilityRole="button" accessibilityLabel="Back to the map" style={styles.leave}>
              <Icon name="x" size={20} color={p.mute} />
            </Press>
          ) : null}
        </Reveal>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  field: {
    position: 'absolute', left: 16, right: 16, top: TOP, height: TALL, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 4, borderRadius: 10,
  },
  inUse: { flex: 1, borderRadius: 10 },
  input: { flex: 1, alignSelf: 'stretch', fontSize: 17, fontWeight: '500' },
  leave: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
