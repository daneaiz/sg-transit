import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { tick } from '../../lib/haptics';
import { dayAndTime, daysAhead, earliest, firstTime, stepTime, timeOn } from '../../lib/leaveTime';
import { clockText } from '../../lib/notice';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { Fold } from '../ui/Fold';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** Held down, the time goes on by itself this often. */
const REPEAT_MS = 110;

/** Asks when a trip to be saved is for: any day, or a day and a time to leave. Mounted only while open. */
export function WhenDrawer({ trip, first, onSave, onClose }: {
  /** What it is for: "Techplace II, 45 min". */
  trip: string;
  /** When the first trip leaves, if there is none before it. Already chosen, with no earlier days. */
  first?: number;
  /** Called once it has slid away. null: any day. */
  onSave(leaveAt: number | null): void;
  onClose(): void;
}) {
  const p = usePalette();
  const [now] = useState(() => Date.now());
  const [offered] = useState(() => (first === undefined ? null : dayAndTime(first)));
  const [days] = useState(() => daysAhead(now).filter((d) => !offered || d.start >= offered.day));
  // null: any day.
  const [day, setDay] = useState<number | null>(offered?.day ?? null);
  const [minutes, setMinutes] = useState(offered?.minutes ?? 0);
  const [saving, setSaving] = useState(false);

  const choose = (start: number | null) => {
    tick();
    setDay(start);
    // A time already chosen stays, if it can still be made on the new day.
    if (start === null) return;
    if (day !== null) setMinutes((m) => Math.max(m, earliest(start, now)));
    else setMinutes(start === offered?.day ? offered.minutes : firstTime(start, now));
  };
  const step = (by: 1 | -1) => {
    if (day === null) return;
    tick();
    setMinutes((m) => stepTime(m, by, day, now));
  };

  return (
    <Drawer
      name="when you are going"
      closing={saving}
      onClose={() => {
        onClose();
        if (saving) onSave(day === null ? null : timeOn(day, minutes));
      }}
      top={
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>When are you going?</Text>
          <Text style={[styles.trip, { color: p.mute }]}>{trip}</Text>
        </>
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.days}>
        <Chip label="Any day" on={day === null} onPress={() => choose(null)} />
        {days.map((d) => <Chip key={d.start} label={d.label} on={day === d.start} onPress={() => choose(d.start)} />)}
      </ScrollView>
      <View style={styles.side}>
        <Fold>
          {day === null ? null : (
            <View style={styles.above}>
              <View style={[styles.time, { borderColor: p.line }]}>
                <Text style={[styles.leave, { color: p.ink }]}>Leave at</Text>
                <Step icon="minus" label="15 minutes earlier" onStep={() => step(-1)} />
                <Text accessibilityLiveRegion="polite" style={[styles.clock, { color: p.ink }]}>{clockText(timeOn(day, minutes))}</Text>
                <Step icon="plus" label="15 minutes later" onStep={() => step(1)} />
              </View>
            </View>
          )}
        </Fold>
        <View style={styles.save}><Button label="Save trip" onPress={() => setSaving(true)} /></View>
      </View>
    </Drawer>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress(): void }) {
  const p = usePalette();
  return (
    <Press
      sinks
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={[styles.chip, { backgroundColor: on ? p.button : p.panel }]}
    >
      <Text style={[styles.chipText, { color: on ? p.onButton : p.ink }]}>{label}</Text>
    </Press>
  );
}

/** A round button that goes on by itself while held. */
function Step({ icon, label, onStep }: { icon: 'minus' | 'plus'; label: string; onStep(): void }) {
  const p = usePalette();
  const latest = useRef(onStep);
  useEffect(() => {
    latest.current = onStep;
  });
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => () => clearInterval(timer.current), []);
  return (
    <Press
      sinks
      onPress={onStep}
      onLongPress={() => {
        stop();
        timer.current = setInterval(() => latest.current(), REPEAT_MS);
      }}
      onPressOut={stop}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.step, { backgroundColor: p.panel }]}
    >
      <Icon name={icon} size={20} color={p.ink} />
    </Press>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  trip: { marginTop: 4, fontSize: 16 },
  strip: { flexGrow: 0 },
  days: { gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22 },
  chipText: { fontSize: 16, fontWeight: '600' },
  side: { paddingHorizontal: 20 },
  // Inside what folds, so the gap opens with it.
  above: { paddingTop: 12 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1 },
  leave: { flex: 1, fontSize: 17, fontWeight: '600' },
  clock: { width: 92, textAlign: 'center', fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  save: { marginTop: 18 },
});
