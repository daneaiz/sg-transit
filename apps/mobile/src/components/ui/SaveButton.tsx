import { StyleSheet } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { tick } from '../../lib/haptics';
import { Pop } from './Appear';
import { BookmarkIcon } from './Icons';
import { Press } from './Press';

/** A bookmark to tap: outlined, and filled once saved. Its own margin lines it up with the edge of the page. */
export function SaveButton({ name, on, onPress }: { /** What it saves, for a screen reader. */ name: string; on: boolean; onPress(): void }) {
  const p = usePalette();
  return (
    <Press
      onPress={() => {
        tick();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={on ? `Remove ${name} from Saved` : `Save ${name}`}
      style={styles.button}
    >
      <Pop on={on}><BookmarkIcon size={26} color={p.ink} filled={on} /></Pop>
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, marginRight: -9, alignItems: 'center', justifyContent: 'center' },
});
