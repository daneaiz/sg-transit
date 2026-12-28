import { StyleSheet, View } from 'react-native';
import type { useNextBus } from '../hooks/useNextBus';
import { usePalette } from '../hooks/usePalette';
import { toEdges } from '../lib/edges';
import { NO_TIMES } from '../lib/stopView';
import { BusTimes } from './BusTimes';
import { LoadingLine } from './ui/Loading';
import { Text } from './ui/Text';

/** When a bus's next ones come, between two lines from edge to edge. */
export function NextBuses({ row, now, stale, missing, loading, error }: ReturnType<typeof useNextBus>) {
  const p = usePalette();
  return (
    <View style={[styles.times, { borderColor: p.line }]}>
      {missing ? <Text style={{ color: p.mute, fontSize: 16 }}>{NO_TIMES}</Text>
        : row ? <BusTimes row={row} now={now} stale={stale} />
        : loading ? <LoadingLine text="Loading bus times" />
        : <Text style={{ color: p.mute, fontSize: 16 }}>{error ? "Couldn't load bus times." : 'No times for this bus.'}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  times: { ...toEdges, flexDirection: 'row', alignItems: 'center', minHeight: 74, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1 },
});
