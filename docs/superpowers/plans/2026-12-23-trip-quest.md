# Trip Quest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Trips tab where a person plans a whole public-transport trip, rides it with a live map from above, and earns points and badges kept on the phone.

**Architecture:** A new API route turns OneMap itineraries into `TripPlan`s (stops, route line, km per stop). All game rules are pure TypeScript in `packages/shared` (scoring, progress, boarding detection, the trip state machine), tested with Vitest. The Expo app adds a persistent store, location handling, and the Trips and Collection screens on top of those functions.

**Tech Stack:** Next.js 16.5 route handlers, Expo SDK 58 + Expo Router, `@maplibre/maplibre-react-native`, `expo-location`, AsyncStorage, Vitest (shared, api), Jest + jest-expo (mobile).

**Spec:** `docs/superpowers/specs/2026-12-23-trip-quest-design.md`. Read it before starting any task.

## Global Constraints

- **Scoring (exact):** bus 5 points per km, MRT 2 points per km, new stop or station 3 each, first ride on a bus service or MRT line 30, each change between vehicles 20, finishing the whole trip 50. Level = floor(points / 300) + 1.
- **Boarding gate (exact):** the boarded button is active only after speed > 10 km/h for ≥ 10 s, with the movement starting within 100 m of a bus leg's boarding stop or 200 m of an MRT leg's boarding station; only fixes with accuracy ≤ 50 m count. MRT legs also unlock when no good fix has arrived for 60 s and the last good fix was ≤ 5 min after being within 200 m of the boarding station. Boarding time = when movement began (or the last good fix before it was lost).
- **Progress (exact):** good fix = accuracy ≤ 50 m and < 30 s old. Time estimate never passes the stop before the alighting stop. "I'm at the next stop" may move at most 2 stops ahead of the time estimate. Location confirms a leg's end within 100 m of the alighting stop. Full leg credit on "This is my stop" needs ≥ 30% of the leg's planned minutes elapsed unless location confirmed; otherwise credit stops up to the time estimate. Trips still open 6 h after start end early automatically.
- **Location off or denied:** trips still run; the trip earns 0 points and the screens show "Turn on location to earn points".
- **Stop identity:** bus stop = its 5-character code (keep leading zeros); MRT/LRT station = its display name (e.g. "Paya Lebar"), so interchanges count once. Seen-keys are `bus:<code>` and `mrt:<name>`. Ride keys are `bus:<service>` and `mrt:<line>`.
- **Ride map modes (exact):** Follow (default): pitch 50, zoom 16, bearing = GPS course when a good fix has speed > 10 km/h and heading ≥ 0, else `bearingAt` the current km; marker placed in the lower third (camera padding). Overview: pitch 0, bearing 0, fitted to the current leg. Panning in Follow shows "Re-centre". Map stays on OneMap raster tiles in v1.
- **Foreground location only.** Never request "Always". No background tasks, no notifications.
- **Copy (exact):** "I've boarded bus {N}", "I've boarded the train", "Activates once the bus starts moving", "Activates once the train starts moving", "I'm at the next stop" (bus) / "I'm at the next station" (MRT), "This is my stop", "End trip here", "Location is off. Trips earn no points", "Turn on location to earn points", "Open Settings", "Allow location". Toasts: "+3 new stop" / "+3 new station", "+20 smooth change".
- **Storage:** AsyncStorage keys `quest.collection.v1` and `quest.activeTrip.v1`. Never write a key whose read failed (same rule as `favouritesStore`). Trip log keeps the newest 200 entries.
- **OneMap:** secrets stay in `apps/api`. Follow the existing `apps/api/lib/onemap.js` and `app/api/onemap/*/route.ts` patterns; read `node_modules/next/dist/docs/` before route code (per `AGENTS.md`). Failures return 502 with `Cache-Control: no-store` and `{ error }`.
- **Existing behaviour unchanged:** Nearby, Map and My stops must behave as today, including their location prompting.
- **Ruling (OneMap has no headsign):** `TripLeg.towards` is the alighting stop's name; UI shows "to {towards}".
- Package manager npm. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit locally; do not push (the controller asks the owner before pushing).

## Review Focus

1. **Bus loops that pass the same stop or road twice** (service 155 at Aft Joo Chiat Pl). Snapping must search forward from the current position and never jump to a later pass; a stop code repeated in one leg counts once for new-stop points. Tests in Task 3 (`snapKm` window) and Task 2 (`legAward` duplicate stop).
2. **App closed mid-ride and reopened much later.** The next `tick` must catch up with the time estimate (capped before the alighting stop), and after 6 h end the trip early keeping earned points. Tests in Task 4.
3. **Storage read failure on launch.** The store must not overwrite the saved collection or active trip with empty data. Test in Task 5.
4. **OneMap itineraries with an unsupported leg** (e.g. mode `TRAM`/`OTHER`, or a bus leg with no stops). Drop that plan, keep the others; an all-dropped answer returns `{ plans: [] }` and the app says no trips found. Tests in Task 1.
5. **Permission denied or Precise Location off** (accuracy worse than 1000 m). The trip still runs with the right banner, and points are 0. Tests in Task 6 (`permissionState`) and Task 4 (`noPoints`).

---

### Task 1: Trip plans from OneMap

**Files:**
- Modify: `packages/shared/src/types.ts` (add trip types)
- Modify: `apps/api/lib/onemap.js`, `apps/api/lib/onemap.d.ts`
- Create: `apps/api/app/api/onemap/trip/route.ts`
- Test: `apps/api/test/trip.test.ts` (fixture `apps/api/test/fixtures/onemap-trip.json` already committed: 3 itineraries from 1.314511,103.909976 to Tampines: bus 33 + EW, 33 + 966 + EW, bus 15)
- Modify: `apps/mobile/src/api.ts`

**Interfaces:**
- Produces (shared types):
  ```ts
  export type TripMode = "bus" | "mrt" | "walk";
  export type TripStop = { code: string; name: string; lat: number; lng: number; km: number };
  export type TripLeg = { mode: TripMode; service: string; towards: string; minutes: number; km: number;
    line: [number, number][]; stops: TripStop[] }; // walk legs: service "", stops = [start, end]
  export type TripPlan = { minutes: number; walkMinutes: number; changes: number; legs: TripLeg[] };
  export type TripPlansResponse = { plans: TripPlan[] };
  ```
- Produces (api): `parseTripPlans(json: unknown): TripPlan[]`, `decodePolyline(s: string): [number, number][]`, `tripPlans(from: {lat,lng}, to: {lat,lng}, now?: Date): Promise<TripPlan[]>`.
- Produces (mobile): `api.tripPlans(from: Point, to: Point): Promise<TripPlan[]>`.

- [ ] **Step 1: Write failing tests** in `apps/api/test/trip.test.ts`:
  - `decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")` equals `[[38.5,-120.2],[40.7,-120.95],[43.252,-126.453]]` (Google's documented example).
  - `parseTripPlans(fixture)` returns 3 plans; plan 0 legs' modes `["walk","bus","walk","mrt"]`, services `["","33","","EW"]`; plan 2 has one bus leg `"15"` with 21 stops (board + 19 intermediate + alight).
  - Bus stop codes keep 5 characters (`plan[0].legs[1].stops[0].code === "83151"`); MRT stop names are title case without "MRT STATION" (`"Tampines"`), codes like `"EW2"`.
  - In every leg, `stops[0].km === 0`, stop km is non-decreasing, and the last stop's km equals `leg.km` within 0.01; `leg.km` = OneMap `distance / 1000`.
  - A copy of the fixture with plan 1's bus leg mode set to `"TRAM"` → 2 plans; with every plan broken → `[]`.
  - `changes` equals the number of non-walk legs minus 1.
- [ ] **Step 2: Run** `npm test -w @transport/api` and see them fail.
- [ ] **Step 3: Implement** in `onemap.js`: `decodePolyline` (standard Google algorithm, precision 5); `parseTripPlans` maps WALK → walk, BUS → bus, SUBWAY → mrt (LRT arrives as SUBWAY), anything else drops the plan; stop names via the existing `place()` / `titleCase` rules; stop km = each stop snapped (nearest point, searching forward only) onto the decoded line, cumulative haversine, then scaled so the last stop equals `leg.km`; `minutes` rounded up to ≥ 1. `tripPlans` calls routing for the current Singapore date and time with `numItineraries: "3"` and the same other params as `route()`. Add declarations to `onemap.d.ts` (import the shared types).
- [ ] **Step 4: Route** `GET /api/onemap/trip?from=lat,lng&to=lat,lng`: 400 when either point is missing or outside Singapore (reuse the `inSingapore`/`parse` approach of `commute/route.ts`); success `{ plans }` with `Cache-Control: public, s-maxage=60, stale-while-revalidate=60`; OneMap error → 502 `no-store` `{ error: "Trip planning is unavailable right now." }`. Add a route test: 400 for `from=0,0`.
- [ ] **Step 5: Mobile client** `api.tripPlans` → `GET /api/onemap/trip?from=lat,lng&to=lat,lng`, returns `plans`.
- [ ] **Step 6: Verify** `npm test -w @transport/api`, `npm run typecheck` (all workspaces) pass.
- [ ] **Step 7: Commit** `feat(api): trip plans with stops and route lines from OneMap`.

### Task 2: Scoring, badges and the collection model

**Files:**
- Create: `packages/shared/src/quest.ts`; export from `packages/shared/src/index.ts`
- Test: `packages/shared/test/quest.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces:
  ```ts
  export const POINTS = { busPerKm: 5, mrtPerKm: 2, newStop: 3, firstRide: 30, change: 20, finish: 50 } as const;
  export const LEVEL_SIZE = 300;
  export type TripLogEntry = { at: number; to: string; legs: string[]; km: number; points: number;
    finished: boolean; noPoints: boolean };
  export type Collection = { version: 1; points: number; km: number; seen: string[]; rode: string[];
    badges: string[]; trips: TripLogEntry[] };
  export const emptyCollection: () => Collection;
  export function seenKey(leg: TripLeg, stop: TripStop): string;      // "bus:83139" | "mrt:Paya Lebar"
  export function rideKey(leg: TripLeg): string;                       // "bus:155" | "mrt:EW"
  export type LegAward = { km: number; distancePoints: number; newStops: string[]; firstRide: boolean;
    change: boolean; points: number; seenAdd: string[]; rideKey: string; mode: "bus" | "mrt" };
  export function legAward(leg: TripLeg, reached: number, seen: ReadonlySet<string>,
    rode: ReadonlySet<string>, isChange: boolean): LegAward;
  export function estimatePlan(plan: TripPlan, c: Collection): { label: string; points: number }[];
  export function applyLeg(c: Collection, a: LegAward): Collection;
  export function closeTrip(c: Collection, entry: TripLogEntry, finishBonus: boolean): Collection;
  export type Badge = { id: string; name: string; how: string; test: (c: Collection) => boolean };
  export const BADGES: Badge[];
  export function levelOf(points: number): { level: number; into: number; toNext: number };
  ```
- [ ] **Step 1: Failing tests:**
  - `legAward(bus leg 5.8 km with 18 stops, reached = 17, empty sets, rode empty, false)` → `distancePoints 29`, `newStops.length 17` (boarding stop excluded), `firstRide true`, `points 29 + 51 + 30`; `seenAdd` includes the boarding stop.
  - Same leg with `reached = 4` → km equals `stops[4].km`, 4 new stops.
  - MRT leg 5.2 km → `distancePoints 10`; interchange stop named "Paya Lebar" with code "EW8" and later "CC9" yields one seen key.
  - A leg whose stops repeat a code (loop) counts that code once.
  - `isChange true` adds 20; a stop already in `seen` earns nothing.
  - `estimatePlan` for the fixture-like Tampines plan lists bus km, MRT km, new stops, first rides, change and "Finish the trip" 50, omitting zero rows.
  - `closeTrip` with `finishBonus` adds 50; trips list is capped at 200 (newest first); `badges` recomputed.
  - `BADGES` ids exactly `first, explore, line, both, km50, regular`: First trip (a finished trip), Explorer (25 seen), Line rider (any `mrt:` ride key), Bus and train (a finished trip whose legs include a bus and an MRT), 50 km club (km ≥ 50), Regular (5 finished trips).
  - `levelOf(0)` → level 1; `levelOf(650)` → `{ level: 3, into: 50, toNext: 250 }`.
- [ ] **Step 2: Run** `npm test -w @transport/shared`; fail.
- [ ] **Step 3: Implement.** Distance points per leg = `Math.round(km * rate)`. `applyLeg` adds points, km (1 decimal), seen and rode (deduplicated). `closeTrip` prepends the entry, adds the finish bonus to points only when `finishBonus`, recomputes badges. A `noPoints` trip is closed with `points: 0` and its legs never passed to `applyLeg`.
- [ ] **Step 4: Run** tests; pass.
- [ ] **Step 5: Commit** `feat(shared): quest scoring, badges and collection`.

### Task 3: Progress along a leg and boarding detection

**Files:**
- Create: `packages/shared/src/tripProgress.ts`; export from index
- Test: `packages/shared/test/tripProgress.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Fix = { lat: number; lng: number; accuracy: number; speed: number | null; at: number }; // speed m/s
  export const isGoodFix: (f: Fix, now: number) => boolean;            // accuracy ≤ 50 and now - at < 30_000
  export function snapKm(leg: TripLeg, p: { lat: number; lng: number }, fromKm: number): number;
  export function indexAtKm(leg: TripLeg, km: number): number;          // last stop with km ≤ km + 0.03
  export function timeIndex(leg: TripLeg, boardedAt: number, now: number): number; // capped at stops.length - 2
  export function canAdvance(current: number, timeIdx: number, lastIndex: number): boolean; // current < lastIndex && current + 1 - timeIdx <= 2
  export function nearEnd(leg: TripLeg, f: Fix): boolean;              // within 100 m of last stop
  export function pointAtKm(leg: TripLeg, km: number): { lat: number; lng: number };
  export function bearingAt(leg: TripLeg, km: number): number;         // degrees 0-360, direction of the line at km
  export type BoardingState = { movingSince?: number; movingFrom?: { lat: number; lng: number };
    lastGood?: Fix; nearAt?: number; evidence?: { kind: "moving" | "underground"; at: number } };
  export function boardingStep(s: BoardingState, leg: TripLeg, f: Fix | null, now: number): BoardingState;
  ```
- [ ] **Step 1: Failing tests:**
  - `snapKm` on a straight line returns the projected km; on a loop line that passes the same point at km 1 and km 4, with `fromKm = 0.5` returns ≈1, with `fromKm = 3.5` returns ≈4 (search window: from `fromKm - 0.2` to `fromKm + 3` km).
  - `timeIndex`: at 50% of `minutes` on an evenly spaced 10-stop leg → 4 or 5 (stop at ≤ 50% km); at 300% → `stops.length - 2` (never the alighting stop).
  - `canAdvance(4, 3, 9)` true (2 ahead), `canAdvance(5, 3, 9)` false (would be 3 ahead), `canAdvance(8, 8, 9)` true (to the last stop), `canAdvance(9, 8, 9)` false (already there).
  - `boardingStep`: fixes at 4 m/s (14.4 km/h) for 10 s starting 80 m from a bus boarding stop → evidence `{ kind: "moving", at: <first fast fix time> }`; starting 150 m away → none; starting 150 m from an MRT station → evidence; 9 s of speed → none; a fix with accuracy 80 m is ignored; `speed: null` computes speed from consecutive good fixes.
  - `bearingAt` on a line going due east → 90 (±1), due north → 0; at the end of the line uses the last segment. `pointAtKm(leg, 0)` is the first line point.
  - MRT: good fix within 200 m at t, then `f = null` steps; at t + 59 s none; at t + 60 s evidence `{ kind: "underground", at: t }`. Same for a bus leg → never.
- [ ] **Step 2: Run**; fail.
- [ ] **Step 3: Implement** with haversine from `packages/shared/src/geo.ts` (reuse its distance helper if present; otherwise add `metres(a, b)` there with a test). Speed threshold `10 / 3.6` m/s.
- [ ] **Step 4: Run**; pass.
- [ ] **Step 5: Commit** `feat(shared): trip progress and boarding detection`.

### Task 4: The trip state machine

**Files:**
- Create: `packages/shared/src/tripMachine.ts`; export from index
- Test: `packages/shared/test/tripMachine.test.ts`

**Interfaces:**
- Consumes: Tasks 2 and 3.
- Produces:
  ```ts
  export type LegStatus = "waiting" | "riding" | "done";
  export type LegState = { status: LegStatus; startedAt?: number; evidence?: "moving" | "underground" | "none" | "dev";
    reached: number; km: number; confirmed: boolean };
  export type ActiveTrip = { version: 1; plan: TripPlan; to: string; startedAt: number; leg: number;
    legs: LegState[]; noPoints: boolean; seen: string[]; rode: string[]; vehicleLegsBoarded: number };
  export type TripEvent =
    | { type: "board"; at: number; evidence: "moving" | "underground" | "none" }
    | { type: "fix"; fix: Fix; now: number } | { type: "tick"; now: number }
    | { type: "nextStop"; now: number } | { type: "myStop"; now: number }
    | { type: "devAdvance" } | { type: "endHere"; now: number };
  export type TripEffect = { type: "leg"; award: LegAward } | { type: "close"; entry: TripLogEntry; finishBonus: boolean }
    | { type: "toast"; text: string };
  export function startTrip(plan: TripPlan, to: string, now: number, c: Collection): ActiveTrip;
  export function tripStep(t: ActiveTrip, e: TripEvent): { trip: ActiveTrip | null; effects: TripEffect[] };
  ```
  `startTrip` copies `c.seen`/`c.rode` into the trip so "new" is judged against collection + this trip. A leading walk leg starts `riding` at `now`. `trip: null` means closed.
- [ ] **Step 1: Failing tests** (build plans from small hand-made legs):
  - Start → leg 0 `waiting`. `board` with evidence `moving` at t → `riding`, `startedAt = t`; a second vehicle leg's board emits toast "+20 smooth change".
  - `board` with evidence `none` sets `noPoints`; closing that trip emits `leg` effects with 0 points never, and `close` with `entry.points 0`, `noPoints true`.
  - `fix` near the alighting stop → leg done with `confirmed`, emits `leg` award for full reach; next walk leg goes `riding`; walk leg finishes after its minutes on `tick` or `nearEnd` fix, next vehicle leg `waiting`.
  - Passing a new stop emits toast "+3 new stop" (MRT: "+3 new station").
  - `tick` long after boarding → `reached` = time index (capped one before the end); `tick` at `startedAt + 6 h` closes as ended early with earned legs kept (`close.finishBonus false`).
  - `nextStop` respects `canAdvance`; `myStop` at 20% of planned minutes without `confirmed` credits only up to the time index; at 40% credits full leg.
  - `myStop` on the last vehicle leg (no walk after) closes with `finishBonus true`; with a trailing walk leg, the walk runs and the trip closes when it ends.
  - `endHere` while riding leg 1 credits leg 1 to `reached`, nothing later, closes `finishBonus false`. `endHere` before any board → `trip: null` with no effects (discard).
  - `devAdvance` moves `reached` by one ignoring caps and marks evidence `dev`.
- [ ] **Step 2: Run**; fail.
- [ ] **Step 3: Implement.** Position source while riding: good fix → `snapKm(leg, fix, state.km)` then `indexAtKm`; otherwise `timeIndex`; `reached` never decreases. Awards come from `legAward(leg, reached, seen, rode, vehicleLegsBoarded > 1)`, then the trip's `seen`/`rode` absorb `seenAdd`/`rideKey`. The `close` entry: `to` = trip `to` when finished, else the last reached stop's name; `legs` labels like `"Bus 155"`, `"EW line"`.
- [ ] **Step 4: Run** `npm test -w @transport/shared`; pass.
- [ ] **Step 5: Commit** `feat(shared): trip state machine`.

### Task 5: Quest store on the phone

**Files:**
- Create: `apps/mobile/src/hooks/questStore.ts`, `apps/mobile/src/hooks/useQuest.ts`
- Test: `apps/mobile/src/hooks/questStore.test.ts`

**Interfaces:**
- Consumes: `KeyValueStorage` from `favouritesStore.ts`; Tasks 2 and 4.
- Produces:
  ```ts
  export function createQuestStore(storage: KeyValueStorage): {
    load(): Promise<boolean>; getCollection(): Collection; getTrip(): ActiveTrip | null;
    start(plan: TripPlan, to: string, now: number): Promise<void>;
    dispatch(e: TripEvent): Promise<TripEffect[]>;  // applies effects to the collection, persists both keys
    subscribe(l: () => void): () => void; };
  export const questStore; // singleton over AsyncStorage
  export function useQuest(): { ready: boolean; collection: Collection; trip: ActiveTrip | null;
    start: ...; dispatch: ...; lastToast: string | null };
  ```
- [ ] **Step 1: Failing tests** with a fake storage:
  - Load with saved collection and trip restores both; corrupt JSON loads as empty and allows writes.
  - `getItem` rejecting → `load()` false, `start`/`dispatch` write nothing (spy on `setItem`), and a later successful load works.
  - `dispatch` of an event producing a `leg` effect writes the collection with the leg's points before writing the trip; a `close` effect writes the log entry and removes the trip (stored as `null`).
  - A stored trip with `version` other than 1 is dropped.
- [ ] **Step 2: Run** `npm test -w @transport/mobile -- questStore`; fail.
- [ ] **Step 3: Implement** following `favouritesStore` patterns. `useQuest` uses `useSyncExternalStore` and keeps the newest toast text for 1.6 s.
- [ ] **Step 4: Run**; pass.
- [ ] **Step 5: Commit** `feat(mobile): quest store for collection and active trip`.

### Task 6: Location for trips

**Files:**
- Create: `apps/mobile/src/lib/tripLocation.ts`, `apps/mobile/src/hooks/useTripLocation.ts`, `apps/mobile/src/components/trip/LocationBanner.tsx`
- Modify: `apps/mobile/app.json` (expo-location plugin option)
- Test: `apps/mobile/src/lib/tripLocation.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type LocationState = "unknown" | "ask" | "granted" | "denied" | "imprecise";
  export function permissionState(p: { status: string; canAskAgain: boolean } | null, lastAccuracy: number | null): LocationState;
  export function useTripLocation(active: boolean): { state: LocationState; fix: Fix | null; request(): Promise<void> };
  export function LocationBanner(props: { state: LocationState; onAllow(): void }): JSX.Element | null;
  ```
- [ ] **Step 1: Failing tests** for `permissionState`: undetermined + canAskAgain → `ask`; denied → `denied`; granted with accuracy 1500 → `imprecise`; granted with 20 → `granted`; null → `unknown`.
- [ ] **Step 2: Run**; fail.
- [ ] **Step 3: Implement.** `useTripLocation(active)` reads permission without prompting; when `active` and granted, `watchPositionAsync({ accuracy: High, timeInterval: 2000, distanceInterval: 0 })`, converting to `Fix` (`speed < 0` → null); stops watching when inactive, when the app goes to the background (`useAppActive`), and on unmount. `request()` calls `requestForegroundPermissionsAsync`. `LocationBanner`: `ask` → explain card with the spec's text ("Trips use your location while the app is open to know when your bus starts moving and which stop you're at. It's only used to plan your trip and is not saved.") and "Allow location"; `denied` → "Location is off. Trips earn no points" + "Open Settings" (`Linking.openSettings()`); `imprecise` → "Turn on Precise Location so trips can tell when your bus moves" + "Open Settings". In `app.json` set the plugin to `["expo-location", { "locationWhenInUsePermission": "Shows stops near you and follows your trip while the app is open." }]`.
- [ ] **Step 4: Run** tests and `npx expo config --type introspect` shows the new `NSLocationWhenInUseUsageDescription`.
- [ ] **Step 5: Commit** `feat(mobile): foreground location for trips`.

### Task 7: Trips tab: planning

**Files:**
- Modify: `apps/mobile/src/app/(tabs)/_layout.tsx` (add `trips` tab titled "Trips", after My stops)
- Create: `apps/mobile/src/app/(tabs)/trips.tsx`, `apps/mobile/src/components/trip/Planner.tsx`, `PlanCard.tsx`, `PlanDetail.tsx`, `LegChip.tsx`
- Create: `apps/mobile/src/lib/tripPlanner.ts` + test `tripPlanner.test.ts`

**Interfaces:**
- Consumes: `api.tripPlans`, `api.searchPlaces`, `getDeviceLocation({ ask: false })`, existing stop search (`src/lib/search.ts`), `useArrivals`, `estimatePlan`, `useQuest`, `LINES` colours from `mrt.ts`.
- Produces: `trips.tsx` renders `<Planner/>` when `trip` is null, else `<RideView/>` (Task 8; until then a placeholder).
  `export function legLabel(leg: TripLeg): string` ("Bus 155", "EW line", "Walk 3 min"), `export function lineColor(service: string): string | null`.
- [ ] **Step 1: Failing tests** for `legLabel` and `lineColor("EW") === "#009645"`, unknown → null.
- [ ] **Step 2: Implement** Planner: From = device location if already granted, else a "Choose a stop" field using stop search; To = place search with results list; then up to 3 `PlanCard`s (total minutes, leg chips, "You could earn N pts"). States: searching, no plans ("No trips found. Try a nearby place."), error with retry. `PlanDetail`: legs in order with "to {towards}", stops count, minutes; first bus leg shows next arrivals for that service at its boarding stop via `useArrivals`; MRT legs no times; a "Start trip" button calling `start(plan, place.building || place.address, Date.now())`. Show `LocationBanner` above Start when state is `ask`/`denied`/`imprecise`.
- [ ] **Step 3: Verify** `npm test` and `npm run typecheck` pass; `npx expo export --platform ios` succeeds.
- [ ] **Step 4: Commit** `feat(mobile): trips tab planner`.

### Task 8: Riding view

**Files:**
- Create: `apps/mobile/src/components/trip/RideView.tsx`, `StopTimeline.tsx`, `TripMap.tsx` (MapLibre; lazy-required like `StopMap` and skipped in Expo Go), `Toast.tsx`
- Create: `apps/mobile/src/lib/rideView.ts` + test `rideView.test.ts`

**Interfaces:**
- Consumes: `useQuest`, `useTripLocation(true)`, `boardingStep`, `tripStep` via `dispatch`, `LocationBanner`.
- Produces: `export function rideSummary(t: ActiveTrip, c: Collection): { nextLabel: string; nextName: string; kmSoFar: number; pointsSoFar: number; underground: boolean; boardText: string | null; boardEnabled: boolean }` — pure, for the header and buttons.
- [ ] **Step 1: Failing tests** for `rideSummary`: waiting bus leg → `boardText "I've boarded bus 155"`; MRT → "I've boarded the train"; `pointsSoFar` includes awarded legs plus the current leg's partial award; riding MRT → `underground true`.
- [ ] **Step 2: Implement** RideView: a 1 s interval dispatches `tick`; each new fix dispatches `fix`; while the current leg is `waiting`, keep a `BoardingState` with `boardingStep` and enable the board button when it has evidence (permission not granted → button enabled, board with evidence `none`); hint text from Global Constraints. Header: next stop, km so far, points so far. Body: `TripMap` (whole trip drawn, fitted to the current leg; bus legs accent colour, MRT legs line colour, walk dotted; moving marker; labels for next stop, leg end, trip end) or nothing in Expo Go; `StopTimeline` with passed stops dimmed and new ones tagged "new", scrolled to the current stop; a Follow/Overview toggle and "Re-centre" per Global Constraints (marker position = `pointAtKm` of the current km); buttons "I'm at the next stop"/"station" (disabled when `canAdvance` is false), "This is my stop" (once the next stop is the alighting stop), menu with "End trip here", and in `__DEV__` a "Fast-forward" button dispatching `devAdvance`. Underground note while riding MRT: "Underground: your position is estimated from time since boarding." Toasts from `lastToast`.
- [ ] **Step 3: Verify** tests, typecheck, `npx expo export --platform ios`.
- [ ] **Step 4: Commit** `feat(mobile): ride view`.

### Task 9: Result and Collection screens

**Files:**
- Create: `apps/mobile/src/app/collection.tsx` (Stack screen, title "Collection"), `apps/mobile/src/components/trip/TripResult.tsx`, `BadgeGrid.tsx`
- Modify: `apps/mobile/src/app/(tabs)/trips.tsx` (show `TripResult` after a `close` effect until dismissed; a "Collection" header button that pushes `/collection`)
- Modify: `apps/mobile/src/hooks/useQuest.ts` (add `lastResult`, cleared by `dismissResult()`)

**Interfaces:**
- Consumes: `useQuest`, `BADGES`, `levelOf`, the last `close` effect's entry and the awards of that trip (keep them in `useQuest` as `lastResult: { entry, rows: {label, points}[], newBadges: string[] } | null`).
- [ ] **Step 1: Test** (jest) `resultRows(effects)` in `apps/mobile/src/lib/rideView.ts`: rows "{km} km by bus", "{km} km by MRT", "{n} new stops and stations", "First ride on 155 and EW", "{n} smooth change(s)", "Finished the whole trip" with the right points; zero rows omitted; a `noPoints` trip yields one row "No points: location was off".
- [ ] **Step 2: Implement** TripResult (headline "You made it to {to}" or "You ended the trip early", total, rows, newly earned badges, "Plan another trip") and Collection (points, level with progress bar and "{toNext} to level {n+1}", km travelled, stops and stations seen, trips, badge grid with locked ones dimmed, trip log newest first, "Kept on this phone only. No account.").
- [ ] **Step 3: Verify** tests, typecheck, export.
- [ ] **Step 4: Commit** `feat(mobile): trip result and collection`.

### Task 10: Ship checks

- [ ] **Step 1:** From the repo root: `npm test`, `npm run typecheck`, `npm run build -w @transport/api`, `npx expo export --platform ios` and `--platform android` in `apps/mobile`. All pass.
- [ ] **Step 2:** Run the API locally (`npm run dev -w @transport/api`) and request `/api/onemap/trip?from=1.314511,103.909976&to=1.3533,103.9452`: 200 with at least one plan whose legs have stops and lines.
- [ ] **Step 3:** Update `README.md` "For the owner" with one short section: how to use Trips, that it needs a new iPhone build, and that points live only on the phone.
- [ ] **Step 4: Commit** `docs: trips in README`.
- [ ] **Step 5 (controller, with the owner's OK):** push to `main` (Vercel redeploys the API), verify the live trip endpoint, then run `eas build --profile preview --platform ios` and give the owner the install link.
