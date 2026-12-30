import { theme, type TripLeg, type TripLogEntry } from '@transport/shared';
import { PLAN_LINERS } from './liners';
import { SHOWN_SOUNDS, soundsSummary } from './loudness';
import { exploreLook, lineLook } from './mapLayers';
import { noticeNow } from './notice';
import { endTripBody, resultHeadline, wayNotice } from './rideView';

jest.mock('./flavour', () => ({ lightApp: true }));

const GAME = /\bXP\b|sticker|quest|collect|\blit\b|light up|level/i;
const bus = { mode: 'bus', service: '155', towards: 'A', minutes: 5, km: 1, line: [], stops: [{ name: 'P' }, { name: 'A' }] } as unknown as TripLeg;
const entry = { to: 'Bugis', finished: true, points: 80 } as TripLogEntry;

it('says nothing of the game', () => {
  const said = [
    endTripBody(75, 'Bugis'), resultHeadline(entry), resultHeadline({ ...entry, ride: true }), ...PLAN_LINERS,
    wayNotice({ ...bus, ride: true }, { ...bus, towards: 'B' }, { wrongWay: true } as never)!.message,
    noticeNow([{ from: '2026-12-30T00:00:00+08:00', until: '2026-12-30T05:00:00+08:00' }], Date.parse('2026-12-30T02:00:00+08:00'))!.text,
    ...SHOWN_SOUNDS.map((s) => `${s.name} ${s.about}`),
  ];
  for (const words of said) expect(words).not.toMatch(GAME);
  expect(endTripBody(75, 'Bugis')).toBe('Bugis can wait.');
  expect(resultHeadline(entry)).toBe('You’re at Bugis');
});

it('has every sound it lists on, without the rewards', () => {
  expect(SHOWN_SOUNDS.map((s) => s.group)).toEqual(['ride', 'taps']);
  expect(soundsSummary({ rewards: false, ride: true, taps: true })).toBe('On');
  expect(soundsSummary({ rewards: true, ride: false, taps: false })).toBe('Off');
});

it.each(['light', 'dark'] as const)('draws no yellow on a %s map', (mode) => {
  const m = mode === 'light' ? theme.map : theme.mapDark;
  const { street, lit, litEdge, ridden, riddenEdge, station, stationRing, litStop, tripStop, glow, bigGlow } = lineLook(m);
  expect(JSON.stringify({ street, lit, litEdge, ridden, riddenEdge, station, stationRing, litStop, tripStop })).not.toContain(theme.accent);
  expect([glow.circleOpacity, bigGlow.circleOpacity]).toEqual([0, 0]);
  const { pickedStation, pickedRing, pickedExit } = exploreLook(mode, m, true);
  expect(JSON.stringify({ pickedStation, pickedRing, pickedExit })).not.toContain(theme.accent);
});
