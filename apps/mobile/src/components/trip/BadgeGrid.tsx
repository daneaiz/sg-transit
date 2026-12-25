import { StyleSheet, View } from 'react-native';
import { BADGES, badgeLevel, type Badge, type Collection } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { amount, badgeProgress, barShare, nextLevel } from '../../lib/badges';
import { Drawer } from '../ui/Drawer';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { Sticker } from './Sticker';

/** Every badge, three to a row: its highest sticker, or an empty outline, and how far along the next is. */
export function BadgeGrid({ collection: c, onOpen }: { collection: Collection; onOpen(badge: Badge): void }) {
  const p = usePalette();
  return (
    <View style={styles.grid}>
      {BADGES.map((b) => {
        const level = badgeLevel(b, c.badges);
        const next = nextLevel(b, c);
        const share = barShare(b, c);
        const progress = badgeProgress(b, c)?.text;
        const state = level === 0 ? 'not earned yet' : b.levels.length > 1 ? `level ${level} of ${b.levels.length}` : 'earned';
        return (
          <Press
            sinks
            key={b.id}
            onPress={() => onOpen(b)}
            accessibilityRole="button"
            accessibilityLabel={`${b.name}, ${state}.${next ? ` Next: ${next.how}` : ''}${progress ? `. ${progress}` : ''}`}
            style={styles.badge}
          >
            <Sticker id={b.id} level={level} size={80} />
            <Text style={[styles.name, { color: level > 0 ? p.ink : p.mute }]}>{b.name}</Text>
            {share === null ? null : (
              <View style={[styles.under, { backgroundColor: p.line }]}>
                <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: p.ink }]} />
              </View>
            )}
          </Press>
        );
      })}
    </View>
  );
}

/** One badge up close: its levels, and how to earn the next. */
export function BadgeDrawer({ badge: b, collection: c, onClose }: { badge: Badge; collection: Collection; onClose(): void }) {
  const p = usePalette();
  const level = badgeLevel(b, c.badges);
  const next = nextLevel(b, c);
  const progress = badgeProgress(b, c);
  const many = b.levels.length > 1;
  return (
    <Drawer
      name={b.name}
      onClose={onClose}
      top={
        <View style={styles.detail}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{b.name}</Text>
          {many ? (
            <View style={styles.levels}>
              {b.levels.map((l, i) => {
                const has = i < level;
                return (
                  <View key={l.at} accessible accessibilityLabel={`${amount(b, l.at)}, ${has ? 'earned' : 'not earned yet'}`} style={styles.level}>
                    <Sticker id={b.id} level={has ? i + 1 : 0} size={96} />
                    <Text style={[styles.at, { color: has ? p.ink : p.mute }]}>{amount(b, l.at)}</Text>
                  </View>
                );
              })}
            </View>
          ) : <Sticker id={b.id} level={level} size={128} />}
          <Text style={[styles.how, { color: next ? p.ink : p.mute }]}>
            {next ? `${level > 0 ? 'Next: ' : ''}${next.how}` : many ? 'All three collected. Show-off 😎' : b.levels[0].how}
          </Text>
          {progress?.text ? (
            <>
              <View style={[styles.bar, { backgroundColor: p.line }]}>
                <View style={[styles.fill, { width: `${progress.share * 100}%`, backgroundColor: p.ink }]} />
              </View>
              <Text style={[styles.progress, { color: p.mute }]}>{progress.text}</Text>
            </>
          ) : many && !next ? null : (
            <Text style={[styles.progress, { color: p.mute }]}>{level > 0 ? 'Earned' : 'Not earned yet'}</Text>
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  badge: { width: '33.33%', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  under: { width: 64, height: 5, borderRadius: 3, overflow: 'hidden' },
  detail: { alignItems: 'center', paddingTop: 4, paddingBottom: 20 },
  title: { marginBottom: 14, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  levels: { flexDirection: 'row', alignSelf: 'stretch' },
  level: { flex: 1, alignItems: 'center', gap: 4 },
  at: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  how: { marginTop: 18, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  bar: { alignSelf: 'stretch', height: 6, marginTop: 14, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  progress: { marginTop: 10, fontSize: 16 },
});
