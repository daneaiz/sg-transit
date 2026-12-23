# Sample trip and over-the-air updates (short design)

## Why
The owner wants to try the whole trip flow at home, without riding a bus. Every change so far has
needed a new iPhone build and a reinstall, which is slow for a non-developer.

## Decisions (owner)
- A **sample trip** plays a simulated ride on the real riding screen. It earns **no points**, and
  nothing is written to the Collection. At the end the result screen says
  "Sample trip: no points saved".
- **Over-the-air updates** go into the next preview build, so later JavaScript-only fixes reach the
  phone when the app is reopened.

## Approaches
1. **Simulated location plus a sped-up clock (chosen).** The same RideView, machine and boarding
   gate run. A simulator feeds the fixes and drives the clock. This tests the real code paths: the
   button unlocking, map follow, stops, toasts and the result screen.
2. Turn on the existing dev-only "Fast-forward" button in preview builds. It is cheap, but it skips
   the boarding gate and the map follow, which are the parts most worth seeing.
3. A recorded video or prototype. This tests nothing in the app.

## Design
- **Entry:** a "Try a sample trip" link on the Trips planner, shown when no trip is active.
- **Plan:** a bundled, static TripPlan built once from the committed OneMap fixture
  (`apps/api/test/fixtures/onemap-trip.json`, first plan: walk, bus 33, walk, EW). It needs no
  network and no location permission.
- **Machine:** `ActiveTrip` gains an optional `sample: true`.
  - A sample trip's `leg` and `close` effects never update the Collection.
  - The store keeps the trip and `lastResult` as usual, so the result screen still shows the rows
    it would have earned, marked as a sample.
  - It is ended or discarded like a real trip.
- **Simulation:**
  - A sample trip swaps `useTripLocation` for a simulated source.
  - The source moves along each leg's line at the leg's planned speed, times a speed-up (target:
    the whole trip takes about 2 minutes).
  - Each vehicle leg starts with a pause at the boarding stop, so the rider sees "Activates once
    the bus starts moving", then the unlock.
  - Underground MRT stretches drop fixes, to show the underground path.
  - The machine and gate get a virtual clock (real elapsed time × speed-up since the sample
    started), so the time-based rules (10 s run, 60 s underground, plausibility, walk minutes)
    behave as they would on a real ride.
  - The rider still taps "I've boarded…" and "This is my stop" themselves.
- **Location state:** shown as granted. No banner, and no permission prompt.
- **Copy:** a "Sample trip" tag on the ride header. The result row reads "Sample trip: no points
  saved".

## Updates
- Add `expo-updates`, with `runtimeVersion` policy `fingerprint` and the preview channel in
  `eas.json`.
- Build once with `eas build --profile preview --platform ios`.
- From then on, JavaScript changes ship with
  `eas update --channel preview --environment preview --platform ios --message "<what changed>"`.
  They arrive the next time the app is opened (or the time after). Native changes still need a build.

## Left to the builder
- The exact speed-up factor and the pause lengths.
- Where the virtual clock lives (a small clock module or hook) and how RideView and the store use it.
- Tests: no Collection write for sample trips; the simulator's positions and timing (pure); a
  sample trip reaching the result.
