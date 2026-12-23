# Trips as the home screen (short design)

## Why
The owner wants trips to be the main thing when the app opens. Nearby, Map and My stops stay
available but come second.

## Decision (owner)
The "Trips only, bus times inside" layout:
- There is no bottom tab bar.
- The app opens on Trips, full screen.
- A **Bus times** button opens the three bus screens.

## Approaches considered
1. Trips first in the existing tab bar: the smallest change, but the bus tabs stay equal in weight.
2. **Trips only, with bus times one level in (chosen).** The cleanest and most game-like layout.
   Bus times are two taps away.
3. Trips home with saved-stop cards plus tabs. Bus checks are quicker, but the home screen gets busier.

## Design
- **Home (`/`)** is the Trips screen. It shows the planner, ride or result screen exactly as today.
  - The header title is "Trips".
  - On the right are two header buttons: **Bus times** and **Collection**. Collection keeps its
    current screen.
  - Both buttons also show during a ride, so bus times are reachable mid-trip.
- **Bus times** is a pushed screen with a back button to Trips.
  - At its top is a three-way switch: **Nearby · Map · My stops**.
  - Each part reuses today's screens unchanged.
  - Stop details (`stop/[code]`) still push from any of them.
  - The switch remembers the last part used while the app is open.
- The bottom tab bar is removed, along with its placeholder ▼ icons.
- No native change is needed, so this ships as an over-the-air update.

## Left to the builder
- The router file layout (for example, the root Stack with `index` = Trips, plus `bus-times`
  holding a segmented control or a top-tabs layout).
- The style of the switch.
- The header button style: text labels, kept readable in light and dark mode.
