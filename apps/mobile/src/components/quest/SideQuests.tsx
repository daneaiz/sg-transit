import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { POINTS } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { openRide } from '../../lib/openRide';
import type { SideQuest } from '../../lib/questHome';
import { Drawer } from '../ui/Drawer';
import { Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { Time } from '../ui/Time';

type Props = { quests: SideQuest[]; onClose(): void; /** Why the list is empty. */ emptyNote: string };

/** The drawer of buses nearby never ridden before. Mounted only while open. */
export function SideQuests({ quests, onClose, emptyNote }: Props) {
  const p = usePalette();
  // The drawer slides away before the bus picked opens.
  const [picked, setPicked] = useState<SideQuest | null>(null);
  return (
    <Drawer
      name="side quests"
      closing={picked !== null}
      onClose={() => {
        onClose();
        if (picked) openRide(picked.stop, picked);
      }}
      top={
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Side quests</Text>
          <Text style={[styles.soft, { color: p.mute }]}>
            Bored and nothing better to do? 🥱 Ride buses you&apos;ve never taken and get off anywhere.
          </Text>
        </>
      }
    >
      <ScrollView contentContainerStyle={styles.list}>
        {quests.length === 0 ? (
          <Text style={[styles.empty, { color: p.ink, borderTopColor: p.line }]}>{emptyNote}</Text>
        ) : null}
        {quests.map((q) => (
          <Quest
            key={q.key}
            quest={q}
            onPress={() => setPicked(q)}
          />
        ))}
      </ScrollView>
    </Drawer>
  );
}

function Quest({ quest: q, onPress }: { quest: SideQuest; onPress(): void }) {
  const p = usePalette();
  const arriving = q.minutes <= 1;
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        `Bus ${q.service}, ${arriving ? 'arriving' : `${q.minutes} min`}, at ${q.stopName}. ` +
        `First ride earns ${POINTS.firstRide} XP`
      }
      style={[styles.quest, { borderTopColor: p.line }]}
    >
      <View style={styles.plate}><Plate label={q.service} /></View>
      <View style={styles.fill}>
        <Text style={[styles.stop, { color: p.ink }]} numberOfLines={1}>{q.stopName}</Text>
        <Text style={[styles.reward, { color: p.mute }]}>+{POINTS.firstRide} XP first ride</Text>
      </View>
      <Time label={arriving ? 'Arr' : `${q.minutes} min`} />
    </Press>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  soft: { marginTop: 4, fontSize: 16, lineHeight: 21 },
  list: { paddingHorizontal: 20 },
  empty: { paddingVertical: 20, borderTopWidth: 1, fontSize: 16, lineHeight: 22 },
  quest: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 68, paddingVertical: 10, borderTopWidth: 1 },
  plate: { width: 68, alignItems: 'flex-start' },
  stop: { fontSize: 16, fontWeight: '600' },
  reward: { fontSize: 15 },
});
