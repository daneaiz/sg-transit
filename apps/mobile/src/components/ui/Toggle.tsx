import { StyleSheet, Switch } from 'react-native';
import { usePalette } from '../../hooks/usePalette';

/** An on and off switch, for the end of a row. */
export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange(on: boolean): void }) {
  const p = usePalette();
  return (
    <Switch
      accessibilityLabel={label}
      value={on}
      onValueChange={onChange}
      trackColor={{ true: p.button, false: p.line }}
      thumbColor={on ? p.onButton : '#ffffff'}
      ios_backgroundColor={p.line}
      style={styles.middle}
    />
  );
}

const styles = StyleSheet.create({
  // An iPhone's switch puts itself at the top of its row, whatever the row says.
  middle: { alignSelf: 'center' },
});
