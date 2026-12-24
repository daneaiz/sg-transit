# Just ride (short design)

## Why
"Buses to try" promised points for a first ride, but points needed a trip with a destination. The owner asked for
a way to board any bus and collect points.

## Decision (owner approved the proposal in chat)
- Tap a bus under **Side quests** on Quest, or **Ride this bus** at a stop: its next buses, the most it can earn and the stops ahead.
- **Ride this bus**, then the usual boarding button, then **I got off** at any stop.
- Same points as a trip for distance, new stops and first ride. No finish bonus, and a ride never counts as a
  finished trip for badges: otherwise one stop would earn both.

## Approaches considered
1. **A trip with one bus leg to the end of the route (chosen).** Reuses boarding, scoring, the map and saving.
2. A separate ride mode with its own tracking. Two sets of rules to keep the same.

## Rules
- Routes come from LTA BusRoutes (`packages/shared/data/routes.json`, written by `npm run stops`).
- LTA gives stops, not roads, so the line runs straight between stops. A position counts as on the route within
  150 m of the line, or a quarter of the gap between far-apart stops, 2 km at most.
- Position comes from location only, never from the clock: a ride the rider forgot to end collects nothing more.
- After the phone was locked, the first position catches up on every stop passed. **I got off** waits up to 10 s for it.
- A ride left open ends by itself at the last stop, or after 6 hours.

## Known limits
- A service that calls twice at a stop starts from its first call.
