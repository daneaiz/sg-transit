# Quest as the main screen (short design)

## Why
The owner wants the quest to be the main thing in the app, with bus times and the rest secondary.
Replaces the layout in `2026-12-24-home-screen-design.md`.

## Decision (owner agreed to the proposal, then asked for the Quest screen in the preview)
- Three tabs at the bottom: **Quest** (opens first), **Buses**, **Me**.
- **Quest** is a night map of Singapore with every bus stop as a faint dot. Collected stops are lit yellow.
  Around it: level and points, the closest goal, **Where to?** and **Side quests**.
- **Buses** has stop search, Nearby, Map and My Stops. **Me** is the former Stats.
- A trip has the screen to itself, from planning to its result. Then the map comes back.

## Approaches considered
1. **The map as the game board (chosen).** The collection already exists; it was hidden in Stats.
2. A list of quest cards. Simpler, but gives no sense of the city filling up.

## Rules (no new scoring)
- Goal: first trip, then the unearned badge closest to done, then the next level.
- Side quests: buses at the 3 closest stops, never ridden, and reachable on foot in time. They open in a drawer from
  a plain text button under **Where to?**. The sample trip is offered on the Buses tab only.

## Top of the screen
The map fills the top, behind the clock. Three small stats float on it: level with XP towards the next one, bus
stops lit and stations lit. An icon turns yellow with the first one lit; a tap on it
shows how many there are in all. OneMap's tiles stop in a straight line across
Johor, so its land is carried on north in the same colour (`JOHOR_LAND`). The owner turned down a round level badge, a
large count and a solid header.
It opens on the whole island, then moves to the rider once the phone is found. Without a location it stays.

## Stations
Stations are collected by name. `packages/shared/data/stations.json` says where each one is
(`npm run stations`, from OneMap). Only stations the trip planner serves are
listed (186), so the total can be reached.

## Next
- New stops lighting up on the map after a trip.
