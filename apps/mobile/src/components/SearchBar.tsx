import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import type { PlaceResult } from '@transport/shared';
import { api } from '../api';
import { createRequestGate, localStopResults, shouldSearchPlaces } from '../lib/search';

type Props = {
  onPickStop: (code: string) => void;
  onPickPlace: (p: PlaceResult) => void;
};

const DEBOUNCE_MS = 300;

export function SearchBar({ onPickStop, onPickPlace }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const gate = useRef(createRequestGate()).current;

  const stopResults = useMemo(() => localStopResults(query), [query]);

  useEffect(() => {
    // Any change to the query makes earlier in-flight place requests stale.
    const isCurrent = gate.next();
    setPlaces([]);
    if (!shouldSearchPlaces(query)) return;
    const timer = setTimeout(() => {
      api
        .searchPlaces(query.trim())
        .then((r) => {
          if (isCurrent()) setPlaces(r.slice(0, 5));
        })
        .catch(() => {
          // a failed place search quietly hides the section
        });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, gate]);

  return (
    <View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search stop name, code, road or place"
        placeholderTextColor={p.mute}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
        accessibilityLabel="Search bus stops and places"
        style={[styles.input, { color: p.ink, backgroundColor: p.panel, borderColor: p.line }]}
      />
      {stopResults.length > 0 && (
        <View>
          <Text style={[styles.heading, { color: p.mute }]}>Stops</Text>
          {stopResults.map((s) => (
            <Pressable
              key={s.code}
              onPress={() => onPickStop(s.code)}
              accessibilityRole="button"
              accessibilityLabel={`${s.name}, stop ${s.code}`}
              style={[styles.row, { borderColor: p.line }]}
            >
              <Text style={[styles.title, { color: p.ink }]}>{s.name}</Text>
              <Text style={{ color: p.mute }}>
                {s.code} · {s.road}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {places.length > 0 && (
        <View>
          <Text style={[styles.heading, { color: p.mute }]}>Places</Text>
          {places.map((pl, i) => (
            <Pressable
              key={`${pl.postcode}-${pl.lat}-${pl.lng}-${i}`}
              onPress={() => onPickPlace(pl)}
              accessibilityRole="button"
              accessibilityLabel={`${pl.building || pl.address}, place`}
              style={[styles.row, { borderColor: p.line }]}
            >
              <Text style={[styles.title, { color: p.ink }]}>{pl.building || pl.address}</Text>
              <Text style={{ color: p.mute }}>{pl.address}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    margin: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    borderWidth: 1,
    borderRadius: theme.radius,
  },
  heading: { marginHorizontal: 12, marginTop: 8, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  row: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  title: { fontSize: 16, fontWeight: '600' },
});
