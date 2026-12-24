import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BADGES, theme, type Badge, type Collection } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { badgeProgress } from '../../lib/questHome';
import { Drawer } from '../ui/Drawer';
import { BusIcon, Icon, RoadIcon, TrainIcon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** Every badge, three to a row: yellow once earned. A tap says how to earn it. */
export function BadgeGrid({ collection: c, first }: { collection: Collection; /** The id of a badge to open at once. */ first?: string }) {
  const p = usePalette();
  const [open, setOpen] = useState<Badge | null>(() => BADGES.find((b) => b.id === first) ?? null);
  const close = useCallback(() => setOpen(null), []);
  return (
    <View style={styles.grid}>
      {BADGES.map((b) => {
        const has = c.badges.includes(b.id);
        return (
          <Press
            sinks
            key={b.id}
            onPress={() => setOpen(b)}
            accessibilityRole="button"
            accessibilityLabel={`${b.name}, ${has ? 'earned' : 'locked'}. ${b.how}`}
            style={styles.badge}
          >
            <BadgeIcon id={b.id} earned={has} size={62} />
            <Text style={[styles.name, { color: has ? p.ink : p.mute }]}>{b.name}</Text>
          </Press>
        );
      })}
      {open ? <BadgeDrawer badge={open} collection={c} onClose={close} /> : null}
    </View>
  );
}

function BadgeDrawer({ badge: b, collection: c, onClose }: { badge: Badge; collection: Collection; onClose(): void }) {
  const p = usePalette();
  const has = c.badges.includes(b.id);
  const progress = has ? null : badgeProgress(b.id, c);
  return (
    <Drawer
      name={b.name}
      onClose={onClose}
      top={
        <View style={styles.detail}>
          <BadgeIcon id={b.id} earned={has} size={96} />
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{b.name}</Text>
          <Text style={[styles.how, { color: p.mute }]}>{b.how}</Text>
          {progress ? (
            <>
              <View style={[styles.bar, { backgroundColor: p.line }]}>
                <View style={[styles.fill, { width: `${progress.share * 100}%`, backgroundColor: p.ink }]} />
              </View>
              <Text style={[styles.progress, { color: p.mute }]}>{progress.text}</Text>
            </>
          ) : (
            <Text style={[styles.state, { color: p.ink }]}>{has ? 'Earned' : 'Not earned yet'}</Text>
          )}
        </View>
      }
    />
  );
}

/** A badge's round picture, yellow once earned. */
export function BadgeIcon({ id, earned = false, plain, size }: {
  id: string; earned?: boolean; size: number;
  /** Dark on white, to stand on yellow. */
  plain?: boolean;
}) {
  const p = usePalette();
  const color = earned || plain ? theme.onAccent : p.mute;
  const drawn = { color, size: size * 0.42 };
  return (
    <View
      style={[
        styles.icon,
        { width: size, height: size, borderRadius: size / 2, borderColor: p.edge },
        plain && { borderColor: theme.onAccent, backgroundColor: '#ffffff' },
        earned && { borderColor: theme.onAccent, backgroundColor: theme.accent },
      ]}
    >
      {id === 'first' ? <Icon name="flag" {...drawn} /> : null}
      {id === 'explore' ? <Icon name="search" {...drawn} /> : null}
      {id === 'line' ? <TrainIcon {...drawn} /> : null}
      {id === 'both' ? <BusIcon {...drawn} /> : null}
      {id === 'km50' ? <RoadIcon {...drawn} /> : null}
      {id === 'regular' ? <Icon name="check" {...drawn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  badge: { width: '33.33%', alignItems: 'center', gap: 8 },
  icon: { alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  name: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  detail: { alignItems: 'center', paddingTop: 12, paddingBottom: 20 },
  title: { marginTop: 16, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  how: { marginTop: 2, fontSize: 17, textAlign: 'center' },
  bar: { alignSelf: 'stretch', height: 6, marginTop: 24, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  progress: { marginTop: 10, fontSize: 16 },
  state: { marginTop: 16, fontSize: 16, fontWeight: '600' },
});
