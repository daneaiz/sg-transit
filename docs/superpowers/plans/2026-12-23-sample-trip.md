# Sample Trip and Over-the-Air Updates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the owner play a sped-up simulated trip at home on the real riding screen. It earns no points. Ship JavaScript fixes over the air from now on.

**Architecture:**
- A pure simulator in `packages/shared` turns a TripPlan plus a virtual time into fixes.
- A small clock abstraction lets RideView run on virtual time for sample trips.
- `ActiveTrip.sample` makes the quest store skip every Collection write.
- `expo-updates` is added to the preview build.

**Tech Stack:** TypeScript (Vitest in shared, Jest via jest-expo in mobile), Expo SDK 58, expo-router, EAS Build/Update.

**Spec:** `docs/superpowers/specs/2026-12-23-sample-trip-design.md`. It builds on `docs/superpowers/specs/2026-12-23-trip-quest-design.md`.

## Global Constraints

- A sample trip never changes the Collection: no `applyLeg`, no `closeTrip` write, and no badges.
- `quest.collection.v1` stays byte-identical across a sample trip.
- Exact copy:
  - Planner link: "Try a sample trip"
  - Ride header tag: "Sample trip"
  - Result row: "Sample trip: no points saved"
- The sample needs no network and no location permission. It shows no LocationBanner and never prompts for location.
- The sample plan is bundled and static, generated once from `apps/api/test/fixtures/onemap-trip.json`, first itinerary (walk, bus 33, walk, EW).
- The real-trip behaviour and every existing test stay unchanged.
- The whole sample takes about 2 minutes of real time at the default speed-up. Each vehicle leg starts with a pause at the boarding stop long enough for the boarding gate to show "Activates once the bus starts moving".
- MRT legs drop fixes while underground, after the train has left the boarding station.
- The rider taps "I've boarded…" and "This is my stop" themselves. The simulator never dispatches those events.
- Secrets: never print or commit `apps/api/.env.local` or `apps/mobile/.env`.
- Commits end with the author model's `Co-Authored-By` trailer.

## Review Focus

1. A sample trip started while a real trip exists must be impossible. Start is offered only when no trip is active.
2. The app killed mid-sample and reopened: the sample resumes or expires on virtual time without touching the Collection. Expiry counts against real time since start × speed-up.
3. "End trip here" during a sample: the result shows the sample row, and the Collection is unchanged.
4. Underground in the sample: the underground unlock fires as on a real MRT ride, with no "Location is off" fallback and no 0-point trap.
5. A real trip after a sample: the clock is back to real time, and real location is used again.

---

### Task 1: Sample trip core (shared + store)

**Files:**
- Create: `packages/shared/src/sampleRide.ts`
- Create: `packages/shared/test/sampleRide.test.ts`
- Create: `apps/mobile/src/lib/samplePlan.ts`, which exports the static `SAMPLE_PLAN: TripPlan`. Generate it with a one-off script run through the api parser; don't commit the script unless it is tiny.
- Modify: `packages/shared/src/tripMachine.ts` (`ActiveTrip.sample?: true`; `startTrip(plan, to, now, c, opts?: { sample?: boolean })`)
- Modify: `apps/mobile/src/hooks/questStore.ts`, `useQuest.ts` (`startSample(now)`; skip Collection writes when `trip.sample`; `lastResult.sample`)
- Modify: `apps/mobile/src/lib/rideView.ts` (`resultRows`, sample row)

**Interfaces:**
- Produces:
  - `SPEED_UP` (default speed-up; choose so the sample plan's total takes about 120 s real)
  - `BOARD_PAUSE_S` (virtual seconds at a boarding stop)
  - `sampleTime(startedAt: number, realNow: number, speed = SPEED_UP): number` (virtual epoch ms)
  - `sampleFix(plan: TripPlan, startedAt: number, virtualNow: number): Fix | null`, where `Fix` comes from tripProgress, with speed in m/s and accuracy 10. It returns null when underground (an MRT leg after it has left its first station).
  - `samplePhase(...)`, only if the UI needs it.
- Consumes: `pointAtKm`, `Fix` and `isGoodFix` from tripProgress.

- [ ] **Step 1: Failing tests (shared)**
  - `sampleFix` at the start of a vehicle leg's pause sits within 100 m of the boarding stop with speed 0.
  - After the pause, it moves along the line at more than 10 km/h (speed > 2.78 m/s), and 10 virtual seconds later it is still within the 100 m start radius rule. So feeding these fixes to `boardingStep` yields `moving` evidence. Test that with the real `boardingStep`.
  - An MRT leg: null fixes after leaving the station. Feeding those to `boardingStep` yields `underground` evidence after 60 virtual seconds.
  - After the plan's total duration plus the pauses, the fix sits at the final stop.
  - `sampleTime` maps 120 s real to roughly the plan's total virtual length.
- [ ] **Step 2: Failing tests (mobile, jest)**
  - `startSample` then a full `devAdvance` / `myStop` run to close: `quest.collection.v1` is unchanged (byte-equal), and `lastResult.sample === true`.
  - `resultRows` for a sample gives the earned rows plus a last row "Sample trip: no points saved".
  - `endHere` on a sample: no Collection write.
  - A sample start while a trip exists is ignored.
- [ ] **Step 3: Implement.**
  - The simulator plays legs back to back.
  - Each vehicle leg is a pause of `BOARD_PAUSE_S` followed by travel at `leg.km / leg.minutes`.
  - Walk legs travel at their planned pace.
  - The virtual clock and the simulated position must agree with the machine's time rules, so the rider can tap "This is my stop" as the simulated vehicle arrives.
- [ ] **Step 4: Verify.** Run `npm test` at the root and `npm run typecheck`.
- [ ] **Step 5: Commit** `feat: sample trip core (simulator, no-points store path)`.

### Task 2: Sample trip on screen

**Files:**
- Create: `apps/mobile/src/hooks/useTripClock.ts`. It returns `{ now(): number }` and an interval-driven state value: real time for real trips, `sampleTime` for sample trips.
- Create: `apps/mobile/src/hooks/useSampleLocation.ts`. Same shape as `useTripLocation`: `{ state: 'granted', fix, request }`. It emits `sampleFix` every 1 s of real time.
- Modify: `apps/mobile/src/components/trip/RideView.tsx`
  - Replace every `Date.now()` with the clock.
  - Pick the location source by `trip.sample`. Call both hooks unconditionally and pass `active` flags, so the hook order stays fixed.
  - Show the "Sample trip" tag in the header.
- Modify: `apps/mobile/src/components/trip/Planner.tsx`. Add the "Try a sample trip" link, shown only when no trip is active. It calls `startSample(Date.now())`.
- Modify: `apps/mobile/src/components/trip/TripResult.tsx` to show the sample row.

- [ ] **Step 1: Failing tests** for any new pure helper. For example, a `rideClockNow(trip, realNow)` helper picks real or sample time.
- [ ] **Step 2: Implement.**
  - Real trips must behave exactly as before: same tick intervals, same gate.
  - Sample trips need no location permission. The real location watch must not start while a sample is active (`useTripLocation(!trip.sample)`).
- [ ] **Step 3: Verify.** Run `npm test`, `npm run typecheck`, and `npx expo export --platform ios` in apps/mobile.
- [ ] **Step 4: Commit** `feat(mobile): play a sample trip from the Trips tab`.

### Task 3: Over-the-air updates

**Files:**
- Modify: `apps/mobile/package.json` (add `expo-updates` with `npx expo install expo-updates`)
- Modify: `apps/mobile/app.json` (`runtimeVersion: { policy: "fingerprint" }`; `updates.url` from `npx eas-cli update:configure`, which also sets the project's update URL)
- Modify: `apps/mobile/eas.json` (`"preview": { ..., "channel": "preview" }`)
- Modify: `README.md`, "For the owner". Add one line: most fixes now arrive by reopening the app, sometimes twice, and a new build is needed only for native changes.

- [ ] **Step 1:** Run `npx expo install expo-updates`, then `npx eas-cli update:configure --platform ios --non-interactive` (or set the fields by hand if it prompts). Check that `npx expo config --type public` shows `updates.url` and `runtimeVersion`.
- [ ] **Step 2: Verify.** Run `npm test`, `npm run typecheck`, and `npx expo export --platform ios`.
- [ ] **Step 3: Commit** `feat(mobile): over-the-air updates on the preview channel`.
- [ ] **Step 4 (controller, with the owner's OK):**
  - Push to main.
  - Run `eas build --profile preview --platform ios`.
  - Give the owner the install link.
  - After that, JavaScript-only fixes ship with `eas update --channel preview --environment preview --platform ios --message "<what changed>"`.
