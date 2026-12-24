# Quest as the main screen (short design)

## Why
The owner wants the quest to be the main thing in the app, with bus times and the rest secondary.
Replaces the layout in `2026-12-24-home-screen-design.md`.

## Decision (owner agreed to the proposal, then asked for the Quest screen in the preview)
- Three tabs at the bottom: **Quest** (opens first), **Buses**, **Me**.
- **Quest** is a night map of Singapore with every bus stop as a faint dot. Collected stops are lit yellow.
  Around it: level and points, the closest goal, buses to try nearby, and **Where to?**.
- **Buses** has stop search, Nearby, Map and My Stops. **Me** is the former Stats.
- A trip has the screen to itself, from planning to its result. Then the map comes back.

## Approaches considered
1. **The map as the game board (chosen).** The collection already exists; it was hidden in Stats.
2. A list of quest cards. Simpler, but gives no sense of the city filling up.

## Rules (no new scoring)
- Goal: first trip, then the unearned badge closest to done, then the next level.
- Buses to try: at the 3 closest stops, never ridden, and reachable on foot in time. Pinned ones come first.

## Top of the screen
Level badge, XP and one bar, on a dark top that fades into the map. The map runs up behind it, and the island sits
right below, so the edge where OneMap's tiles end stays covered. How many stops are lit is on the map, bottom left.
A new player sees what there is to do ("5,212 stops to light up"), not zeros.

## Stations
Stations are collected by name. `packages/shared/data/stations.json` says where each one is
(`npm run stations`, from OneMap). Uncollected stations are not drawn: the list includes unopened ones.

## Next
- New stops lighting up on the map after a trip.
