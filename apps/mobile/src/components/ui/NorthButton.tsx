import type { CameraRef, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useImperativeHandle, useRef, useState, type Ref, type RefObject } from 'react';
import { Platform, StyleSheet, View, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { onScreen } from '../../lib/compass';
import { isTurned, northUp, type Lie } from '../../lib/north';
import { Reveal } from './Appear';
import { MapButton, MapButtons } from './MapButton';
import { Text } from './Text';

export type NorthRef = { see(e: NativeSyntheticEvent<ViewStateChangeEvent>): void };

const TURN_MS = 500;

/**
 * Turns a map north up again, and flat. Only there while the map is turned, its needle pointing north. Told of each move through its
 * ref, so that the map is not drawn again.
 */
export function NorthButton({ camera, style, ref }: { camera: RefObject<CameraRef | null>; style?: StyleProp<ViewStyle>; ref: Ref<NorthRef> }) {
  const p = usePalette();
  const [lie, setLie] = useState({ bearing: 0, pitch: 0 });
  const now = useRef<Lie>({ zoom: 0, bearing: 0, pitch: 0 });
  useImperativeHandle(ref, () => ({
    see: ({ nativeEvent: { zoom, bearing, pitch } }) => {
      now.current = { zoom, bearing, pitch };
      setLie((was) => (was.bearing === bearing && was.pitch === pitch ? was : { bearing, pitch }));
    },
  }), []);
  const straighten = () => void camera.current?.setStop({ ...northUp(now.current, Platform.OS === 'ios'), duration: TURN_MS, easing: 'ease' });
  return (
    <Reveal from={0} style={style} pointerEvents="box-none">{isTurned(lie) ? (
      <MapButtons palette={p}>
        <MapButton label="Turn the map north up" onPress={straighten}>
          <View style={[styles.needle, { transform: [{ rotate: `${onScreen(0, lie.bearing, lie.pitch)}deg` }] }]}>
            <Text style={[styles.letter, { color: p.ink }]} allowFontScaling={false}>N</Text>
            <View style={[styles.half, styles.north, { borderBottomColor: p.ink }]} />
            <View style={[styles.half, styles.south, { borderTopColor: p.mute }]} />
          </View>
        </MapButton>
      </MapButtons>
    ) : null}</Reveal>
  );
}

const styles = StyleSheet.create({
  needle: { width: 32, height: 32, alignItems: 'center' },
  letter: { height: 12, fontSize: 12, lineHeight: 12, fontWeight: '700' },
  half: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  north: { marginTop: 1, borderBottomWidth: 9 },
  south: { marginTop: 1, borderTopWidth: 9 },
});
