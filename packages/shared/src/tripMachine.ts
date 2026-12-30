import { legAward, POINTS, rideKey, seenKey, type Collection, type LegAward, type TripLogEntry } from "./quest";
import { canAdvance, indexAtKm, isGoodFix, nearEnd, rideKm, snapOnLine, timeIndex, type Fix, type Known } from "./tripProgress";
import type { TripLeg, TripPlan } from "./types";

// A trip in progress, driven by the phone one event at a time. Pure: tripStep never changes the trip it is given.

export type LegStatus = "waiting" | "riding" | "done";
/**
 * reached: index into the leg's stops of the furthest stop reached. km: the last snapped location along the leg.
 * confirmed: location put the rider at the alighting stop. award: what the leg earned, once done.
 */
export type LegState = {
  status: LegStatus; startedAt?: number; evidence?: "moving" | "underground" | "none" | "dev";
  reached: number; km: number; confirmed: boolean; award?: LegAward;
};
/** lastFixAt: when the last good fix was taken. */
export type ActiveTrip = {
  version: 1; plan: TripPlan; to: string; startedAt: number; leg: number;
  legs: LegState[]; noPoints: boolean; seen: string[]; rode: string[]; vehicleLegsBoarded: number;
  lastFixAt?: number;
  /** A sample trip: a pretend ride on virtual time (see sampleRide). What it earns is shown but never saved. */
  sample?: true;
};
export type TripEvent =
  | { type: "board"; at: number; evidence: "moving" | "underground" | "none" }
  | { type: "fix"; fix: Fix; now: number } | { type: "tick"; now: number }
  | { type: "nextStop"; now: number } | { type: "myStop"; now: number }
  | { type: "devAdvance" } | { type: "endHere"; now: number }
  /** The next vehicle leg's boarding gate found evidence during the walk to it: the walk is over. */
  | { type: "endWalk"; now: number }
  /** The rider says the walk under way is over: at the next stop, or at the end of the trip. */
  | { type: "arrived"; now: number }
  /** The rider is on the bus going the other way: a ride with no destination follows that one instead. */
  | { type: "changeRide"; plan: TripPlan }
  /** The walk under way goes another way between the same two places, as through a gate. leg: which one it is. */
  | { type: "changeWalk"; leg: number; walk: TripLeg; now: number };
export type TripEffect = { type: "leg"; award: LegAward } | {
    type: "close"; entry: TripLogEntry; finishBonus: boolean;
    /** The buses and trains boarded, and the furthest stop reached on each. leg: which of the plan's it is. Known without location too. */
    rode: { leg: number; reached: number }[];
  }
  | { type: "toast"; text: string };

const EXPIRE_MS = 6 * 3600_000;
export const FIX_FRESH_MS = 30_000;
/**
 * A fix near the alighting stop confirms it only once the rider is within this of the leg's end along the line,
 * or, late enough in the leg to be plausible (as "This is my stop" judges it), when the fix is off the line ahead
 * of the rider (the phone was locked and woke there): a loop passing near its end early on does not end the leg.
 */
const END_KM = 0.3;
const ON_LINE_KM = 0.05;
/** A walk's place along its way moves on only by this much: location wanders a little, and the map turns with it. */
const WANDER_KM = 0.015;
/** Share of a leg's planned minutes that must pass before "This is my stop" counts the whole leg. */
const PLAUSIBLE_SHARE = 0.3;
/** Between fixes a bus on a ride may have gone this fast: how far on to look after the phone was locked. */
const RIDE_KMH = 60;

/** Whether the trip is a bus ridden with no destination. */
export const isRide = (t: Pick<ActiveTrip, "plan">): boolean => t.plan.legs[0]?.ride === true;

/** Whether no good fix has come for a while, so that the rider's place has to be guessed from the time. */
export const locationLost = (t: ActiveTrip, now: number): boolean =>
  t.lastFixAt === undefined || now - t.lastFixAt >= FIX_FRESH_MS;

/** Where the rider was last known to be on the leg under way: at the last good fix on it, else where it started. */
export function lastKnown(t: ActiveTrip): Known {
  const { km, startedAt } = t.legs[t.leg];
  const at = startedAt ?? t.startedAt;
  return t.lastFixAt !== undefined && t.lastFixAt > at ? { km, at: t.lastFixAt } : { km: 0, at };
}

/** opts.sample: start a sample trip; now and every later event's time are then virtual (see sampleTime). */
export function startTrip(plan: TripPlan, to: string, now: number, c: Collection, opts?: { sample?: boolean }): ActiveTrip {
  const legs = plan.legs.map((): LegState => ({ status: "waiting", reached: 0, km: 0, confirmed: false }));
  const t: ActiveTrip = {
    version: 1, plan, to, startedAt: now, leg: 0, legs, noPoints: false,
    seen: [...c.seen], rode: [...c.rode], vehicleLegsBoarded: 0,
  };
  if (opts?.sample) t.sample = true;
  if (plan.legs[0]?.mode === "walk") Object.assign(legs[0], { status: "riding", startedAt: now });
  return t;
}

export function tripStep(trip: ActiveTrip, e: TripEvent): { trip: ActiveTrip | null; effects: TripEffect[] } {
  const t: ActiveTrip = { ...trip, legs: trip.legs.map((l) => ({ ...l })), seen: [...trip.seen], rode: [...trip.rode] };
  const step = new Step(t);
  return { trip: step.run(e), effects: step.effects };
}

class Step {
  effects: TripEffect[] = [];
  constructor(private t: ActiveTrip) {}

  private get leg(): TripLeg { return this.t.plan.legs[this.t.leg]; }
  private get state(): LegState { return this.t.legs[this.t.leg]; }
  private get last(): number { return this.leg.stops.length - 1; }
  private get vehicleRiding(): boolean { return this.leg.mode !== "walk" && this.state.status === "riding"; }
  private get walking(): boolean { return this.leg.mode === "walk" && this.state.status === "riding"; }

  run(e: TripEvent): ActiveTrip | null {
    switch (e.type) {
      case "board": return this.board(e.at, e.evidence);
      case "fix": return this.fix(e.fix, e.now);
      case "tick": return this.tick(e.now);
      case "nextStop": {
        if (!this.vehicleRiding) return this.t;
        const s = this.state;
        // The alighting stop is reached by location or by "This is my stop", not by this tap.
        if (canAdvance(s.reached, timeIndex(this.leg, lastKnown(this.t), e.now), this.last - 1)) this.reach(s.reached + 1);
        return this.t;
      }
      case "myStop": return this.myStop(e.now);
      case "devAdvance": {
        // Development builds only. Up to the alighting stop; "This is my stop" then counts the whole leg.
        if (!this.vehicleRiding) return this.t;
        this.state.evidence = "dev";
        this.reach(this.state.reached + 1);
        return this.t;
      }
      case "endHere": return this.endEarly();
      case "changeRide": return this.changeRide(e.plan);
      case "changeWalk": return this.changeWalk(e.leg, e.walk, e.now);
      case "arrived": return this.walking ? this.endLeg(e.now) : this.t;
      case "endWalk": {
        const next = this.t.plan.legs[this.t.leg + 1];
        return this.walking && next && next.mode !== "walk" ? this.endLeg(e.now) : this.t;
      }
    }
  }

  private board(at: number, evidence: "moving" | "underground" | "none"): ActiveTrip {
    const s = this.state;
    if (this.leg.mode === "walk" || s.status !== "waiting") return this.t;
    if (evidence === "none") this.t.noPoints = true;
    if (this.t.vehicleLegsBoarded > 0 && !this.t.noPoints) this.toast(`Smooth change! 🎉 +${POINTS.change} XP`);
    Object.assign(s, { status: "riding", startedAt: at, evidence });
    this.t.vehicleLegsBoarded += 1;
    return this.t;
  }

  /** Starts the ride over on another plan, keeping when it was boarded: the next fix finds the rider on its line. */
  private changeRide(plan: TripPlan): ActiveTrip {
    if (!isRide(this.t) || !isRide({ plan }) || this.state.status === "done") return this.t;
    this.t.plan = plan;
    this.t.to = plan.legs[0].towards;
    Object.assign(this.state, { reached: 0, km: 0, confirmed: false });
    // Look as far along the new line as the bus may have gone since boarding.
    delete this.t.lastFixAt;
    return this.t;
  }

  /** Its time starts afresh, so a shorter walk is not over at once. */
  private changeWalk(index: number, walk: TripLeg, now: number): ActiveTrip {
    if (index !== this.t.leg || !this.walking || walk.mode !== "walk") return this.t;
    this.t.plan = { ...this.t.plan, legs: this.t.plan.legs.map((l, i) => (i === index ? walk : l)) };
    Object.assign(this.state, { startedAt: now, km: 0 });
    return this.t;
  }

  private fix(f: Fix, now: number): ActiveTrip | null {
    if (!isGoodFix(f, now) || this.state.status !== "riding") return this.t;
    const lastFixAt = this.t.lastFixAt;
    this.t.lastFixAt = f.at;
    if (this.leg.ride) return this.rideFix(f, now, lastFixAt);
    const s = this.state;
    if (this.walking) {
      if (nearEnd(this.leg, f)) return this.endLeg(now);
      const { km } = snapOnLine(this.leg, f, s.km);
      if (Math.abs(km - s.km) >= WANDER_KM) s.km = km;
      return this.t;
    }

    // The time estimate may have moved reached on past the last fix: search on from there.
    const snap = snapOnLine(this.leg, f, Math.max(s.km, this.leg.stops[s.reached].km));
    s.km = snap.km;
    this.reach(indexAtKm(this.leg, s.km));
    const atEnd = s.km >= this.leg.km - END_KM || (snap.distance > ON_LINE_KM && this.lateInLeg(now));
    if (!nearEnd(this.leg, f) || !atEnd) return this.t;
    s.confirmed = true;
    this.reach(this.last);
    return this.endLeg(now);
  }

  /**
   * A ride's position comes from location alone. A fix away from the route is ignored: the rider has got off.
   * It ends by itself only at the route's last stop.
   */
  private rideFix(f: Fix, now: number, lastFixAt: number | undefined): ActiveTrip | null {
    const s = this.state;
    const hours = Math.max(0, now - Math.max(lastFixAt ?? 0, s.startedAt!)) / 3600_000;
    const km = rideKm(this.leg, f, Math.max(s.km, this.leg.stops[s.reached].km), 3 + hours * RIDE_KMH);
    if (km === null) return this.t;
    s.km = km;
    this.reach(indexAtKm(this.leg, s.km));
    if (!nearEnd(this.leg, f) || s.km < this.leg.km - END_KM) return this.t;
    s.confirmed = true;
    this.reach(this.last);
    return this.endLeg(now);
  }

  private tick(now: number): ActiveTrip | null {
    // Never on a ride: one the rider forgot to end would go on collecting stops.
    if (this.vehicleRiding && !this.leg.ride && locationLost(this.t, now)) {
      this.reach(timeIndex(this.leg, lastKnown(this.t), now));
    }
    if (now - this.t.startedAt >= EXPIRE_MS) return this.endEarly();
    // With location the walk ends where it ends, however long it takes.
    if (this.walking && locationLost(this.t, now) && this.walkedByTime(now)) return this.endLeg(now);
    return this.t;
  }

  /** What was left of the walk from the last place known would be done by now. */
  private walkedByTime(now: number): boolean {
    const last = lastKnown(this.t);
    const left = this.leg.km > 0 ? 1 - last.km / this.leg.km : 1;
    return now - last.at >= left * this.leg.minutes * 60_000;
  }

  private myStop(now: number): ActiveTrip | null {
    if (!this.vehicleRiding) return this.t;
    const s = this.state;
    const plausible = s.confirmed || s.evidence === "dev" || this.lateInLeg(now);
    this.reach(plausible ? this.last : timeIndex(this.leg, lastKnown(this.t), now));
    return this.endLeg(now);
  }

  /** At least the plausible share of the current leg's planned minutes has passed since boarding. */
  private lateInLeg(now: number): boolean {
    return now - this.state.startedAt! >= PLAUSIBLE_SHARE * this.leg.minutes * 60_000;
  }

  /** Moves the current vehicle leg's position on to index (never back), toasting each new stop passed. */
  private reach(index: number) {
    const s = this.state, leg = this.leg;
    const to = Math.min(index, this.last);
    if (to <= s.reached) return;
    if (!this.t.noPoints) {
      const known = new Set([...this.t.seen, ...leg.stops.slice(0, s.reached + 1).map((stop) => seenKey(leg, stop))]);
      for (const stop of leg.stops.slice(s.reached + 1, to + 1)) {
        const key = seenKey(leg, stop);
        if (!known.has(key)) this.toast(`New ${leg.mode === "bus" ? "stop" : "station"}! 🎉 +${POINTS.newStop} XP`);
        known.add(key);
      }
    }
    s.reached = to;
  }

  /** Ends the current leg where it is and moves on: the next leg, or the end of the trip. */
  private endLeg(now: number): ActiveTrip | null {
    const s = this.state;
    s.status = "done";
    if (this.leg.mode === "walk") s.reached = this.last;
    else this.award();

    if (this.t.leg === this.t.legs.length - 1) {
      // A trip that boarded nothing earned nothing: drop it, as ending it early would.
      if (this.t.vehicleLegsBoarded === 0) return this.discard();
      return this.close(true);
    }
    this.t.leg += 1;
    if (this.leg.mode === "walk") Object.assign(this.state, { status: "riding", startedAt: now });
    return this.t;
  }

  /** Awards the current vehicle leg, boarded, up to its reached stop. */
  private award() {
    if (this.t.noPoints) return;
    const a = legAward(this.leg, this.state.reached, new Set(this.t.seen), new Set(this.t.rode),
      this.t.vehicleLegsBoarded > 1);
    this.state.award = a;
    this.t.seen = [...new Set([...this.t.seen, ...a.seenAdd])];
    this.t.rode = [...new Set([...this.t.rode, a.rideKey])];
    this.effects.push({ type: "leg", award: a });
  }

  /** Ends the trip at the current position: the riding vehicle leg counts as far as it got, later legs nothing. */
  private endEarly(): ActiveTrip | null {
    if (this.t.vehicleLegsBoarded === 0) return this.discard();
    if (this.vehicleRiding) {
      this.state.status = "done";
      this.award();
    }
    return this.close(false);
  }

  private discard(): null {
    this.effects = [];
    return null;
  }

  private close(finished: boolean): null {
    const { t } = this;
    const ride = isRide(t);
    const finishBonus = finished && !t.noPoints && !ride;
    const awards = t.legs.flatMap((l) => (l.award ? [l.award] : []));
    const entry: TripLogEntry = {
      at: t.startedAt,
      to: finished ? t.to : this.lastStopName(),
      legs: t.plan.legs.filter((l, i) => l.mode !== "walk" && t.legs[i].startedAt !== undefined)
        .map(rideKey),
      km: Math.round(awards.reduce((sum, a) => sum + a.km, 0) * 10) / 10,
      points: awards.reduce((sum, a) => sum + a.points, 0) + (finishBonus ? POINTS.finish : 0),
      finished: finished && !ride,
      noPoints: t.noPoints,
      ...(ride && { ride: true as const }),
    };
    const rode = t.legs.flatMap(({ startedAt, reached }, leg) =>
      (t.plan.legs[leg].mode !== "walk" && startedAt !== undefined ? [{ leg, reached }] : []));
    this.effects.push({ type: "close", entry, finishBonus, rode });
    return null;
  }

  /** The furthest stop reached on the trip. */
  private lastStopName(): string {
    for (let i = this.t.leg; i >= 0; i--) {
      const s = this.t.legs[i];
      if (s.status !== "waiting") return this.t.plan.legs[i].stops[s.reached].name;
    }
    return this.t.plan.legs[0].stops[0].name;
  }

  private toast(text: string) {
    this.effects.push({ type: "toast", text });
  }
}
