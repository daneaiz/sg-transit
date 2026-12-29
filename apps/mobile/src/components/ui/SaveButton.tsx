import { StyleSheet } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { tick } from '../../lib/haptics';
import { Appear, Pop } from './Appear';
import { BookmarkIcon } from './Icons';
import { Press } from './Press';
import { Text } from './Text';

/** A bookmark to tap: outlined, and filled once saved. Its own margin lines it up with the edge of the page. */
export function SaveButton({ name, on, small, onPress }: {
  /** What it saves, for a screen reader. */
  name: string;
  on: boolean;
  /** For a row that has other buttons: quieter until saved. */
  small?: boolean;
  onPress(): void;
}) {
  const p = usePalette();
  return (
    <Press
      sound={on ? 'tap' : 'save'}
      onPress={() => {
        tick();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={on ? `Remove ${name} from Saved` : `Save ${name}`}
      style={styles.button}
    >
      <Pop on={on}><BookmarkIcon size={small ? 24 : 26} color={small && !on ? p.mute : p.ink} filled={on} /></Pop>
    </Press>
  );
}

/** The same in words, for under a page's main button. */
export function SaveForLater({ on, onPress }: { on: boolean; onPress(): void }) {
  const p = usePalette();
  const label = on ? 'Saved for later' : 'Save for later';
  return (
    <Press
      sound={on ? 'tap' : 'save'}
      onPress={() => {
        tick();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={on ? 'Removes it from Saved' : undefined}
      style={styles.later}
    >
      <Pop on={on} by={1.1}>
        <Appear key={label} from={0} style={styles.words}>
          <BookmarkIcon size={20} color={p.ink} filled={on} />
          <Text style={[styles.label, { color: p.ink }]}>{label}</Text>
        </Appear>
      </Pop>
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, marginRight: -9, alignItems: 'center', justifyContent: 'center' },
  later: { minHeight: 48, marginTop: 2, alignItems: 'center', justifyContent: 'center' },
  words: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 17, fontWeight: '600' },
});
