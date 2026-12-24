import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, useColorScheme, type ScrollViewInstance } from 'react-native';
import { theme } from '@transport/shared';
import type { TimelineStop } from '../../lib/rideView';

/** The current leg's stops: passed ones dimmed, new ones tagged, scrolled to where the rider is. */
export function StopTimeline({ stops, color }: { stops: TimelineStop[]; color: string }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const scroll = useRef<ScrollViewInstance>(null);
  const rows = useRef<number[]>([]);
  const current = stops.findIndex((s) => s.current);

  useEffect(() => {
    const y = rows.current[current];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(y - 40, 0), animated: true });
  }, [current]);

  return (
    <ScrollView ref={scroll} style={styles.list} contentContainerStyle={styles.content}>
      {stops.map((s, i) => (
        <View
          key={i}
          style={[styles.row, { opacity: s.passed ? 0.45 : 1 }]}
          onLayout={(e) => {
            rows.current[i] = e.nativeEvent.layout.y;
            if (i === current) scroll.current?.scrollTo({ y: Math.max(e.nativeEvent.layout.y - 40, 0) });
          }}
        >
          <View style={[styles.dot, { borderColor: color, backgroundColor: s.passed || s.current ? color : p.bg }]} />
          <Text style={[styles.name, { color: p.ink, fontWeight: s.current ? '700' : '400' }]} numberOfLines={1}>
            {s.name}
          </Text>
          {s.isNew ? (
            <View style={styles.tag}>
              <Text style={styles.tagText}>new</Text>
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  name: { flex: 1, fontSize: 15 },
  tag: { backgroundColor: theme.highlight, borderRadius: theme.radius, paddingHorizontal: 6, paddingVertical: 1 },
  tagText: { color: theme.onAccent, fontSize: 12, fontWeight: '700' },
});
