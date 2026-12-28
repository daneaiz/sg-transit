import { useEffect, useRef, useState } from 'react';
import { Easing } from 'react-native';
import { distanceKm, pointAtKm, type Point, type TripLeg } from '@transport/shared';
import { creep, goesOn, guessAt, HOLD_MS, reportOf, type Report } from '../lib/busMove';
import { SPOT_MS } from '../lib/motion';

const EASE = Easing.bezier(0.42, 0, 0.58, 1);
/** Often enough to look steady for something this slow, and easy on the battery. */
const TICK_MS = 60;
/** The most one step makes up for, such as after the app was away. */
const MOST_STEP_MS = 100;

type Shown = { here: Point; km: number | null };

/**
 * Where to show a bus that was last seen at `at`, `km` along its line. Between two updates it creeps along the line, at the pace that
 * gets it to the stop at eta. Off its line, km is null and it glides to each new place. Further than jumpKm it goes there at once.
 */
export function useBusMove(line: TripLeg | null, at: Point, km: number | null, eta: number, jumpKm: number): Shown {
  const { lat, lng } = at;
  const [shown, setShown] = useState<Shown>(() => ({ here: line && km !== null ? pointAtKm(line, km) : { lat, lng }, km }));
  const last = useRef(shown);
  const seen = useRef<Point & { at: number }>(null);
  const before = useRef<{ line: TripLeg; report: Report } | null>(null);
  /** Still to go of a glide from one line, or place off it, to another. */
  const glide = useRef({ lat: 0, lng: 0, at: 0 });

  useEffect(() => {
    let now = Date.now();
    // The same place again tells nothing new.
    if (seen.current?.lat !== lat || seen.current.lng !== lng) seen.current = { lat, lng, at: now };
    const on = line && km !== null ? { line, report: reportOf(km, line.km, seen.current.at, eta) } : null;
    const was = before.current;
    before.current = on;

    const going = on && was && on.line === was.line && last.current.km !== null && goesOn(was.report, on.report);
    let along = going ? last.current.km : on ? guessAt(on.report, on.line.km, now) : km;
    const place = (): Point => (on && along !== null ? pointAtKm(on.line, along) : { lat, lng });
    if (!going) {
      const { here } = last.current, to = place();
      const far = distanceKm(here, to) > jumpKm;
      glide.current = far ? { lat: 0, lng: 0, at: 0 } : { lat: here.lat - to.lat, lng: here.lng - to.lng, at: now };
    }

    let frame = requestAnimationFrame(function step() {
      const time = Date.now(), { at: start, ...off } = glide.current;
      const share = Math.min(Math.max((time - start) / SPOT_MS, 0), 1);
      if (share === 1 && time - now < TICK_MS) {
        frame = requestAnimationFrame(step);
        return;
      }
      const guess = on ? guessAt(on.report, on.line.km, time) : 0;
      if (along !== null) along = creep(along, guess, Math.min(time - now, MOST_STEP_MS));
      now = time;
      const to = place(), left = 1 - EASE(share);
      const here = { lat: to.lat + off.lat * left, lng: to.lng + off.lng * left };
      if (here.lat !== last.current.here.lat || here.lng !== last.current.here.lng || along !== last.current.km) {
        last.current = { here, km: along };
        setShown(last.current);
      }
      const creeping = on !== null && along !== null && (time - on.report.at < HOLD_MS || guess - along > 0.001);
      if (share < 1 || creeping) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [line, lat, lng, km, eta, jumpKm]);
  return shown;
}
