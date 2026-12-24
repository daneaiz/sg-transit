# Home screen (short design)

Approved by the owner from the mock: https://claude.ai/artifact/ApLChsR6uv1VoVfWcsjeRj

## Why
The owner wants one main screen that plans a trip and shows bus times, instead of bus times living
one level in. This replaces the layout in `2026-12-24-trips-home-design.md`.

## Decisions (owner)
- "Trips" is now **Home**. "Collection" is now **Stats**, at the top right.
- Home shows, in order: **Your location / Where to?**, **Nearby / Map** (a switch), **My Stops**.
- **Where to?** finds bus stops as well as places. A stop can be the destination, or opened to see
  its buses.

- Later the same day: **My Stops** became the third tab, right of Map, instead of a section below.

## Approaches considered
1. **One scrolling Home that reuses the stop cards and map (chosen).** Everything is visible at once,
   and it ships over the air.
2. Home as a menu linking to the old bus screens. Less work, but it is not what the mock shows.

## Design
- The yellow top area (title, Stats, search fields) stays put; the sections scroll under it.
- Typing in a field, or picking a destination, replaces the sections with results. Clearing brings
  them back.
- In "Where to?" results, tapping a row makes it the destination. Stop rows also have a **Buses**
  button that opens the stop.
- Nearby shows the 3 closest stops, then "Show more stops" (10). It uses the picked start stop when
  location is off.
- The map takes the space of the list. The tapped stop's times show below it.
- The first look at Home may ask for location, as Nearby did.
- Pull down to refresh times and location.
- A ride fills the screen as before. During a ride only, a **Bus times** button opens the same
  Nearby / Map / My Stops sections, so bus times stay reachable mid-trip.

## Colours (owner, later the same day)
Palette: yellow `#FED415` (primary), `#FDA014`, `#E14535`, `#272831`, `#929397`, `#B8B9C1`, `#EFEFF0`,
`#F5F5F6`, white. It lives in `packages/shared/src/theme.ts`. MRT lines keep LTA's official colours.
Green `#5FC756` is reserved for a bus that is arriving; the stop card will use it in a later redesign.

## Dropped
- Browsing stops around a searched place. The map covers this.

## Constraint
No native change: the iOS fingerprint stays `31fd350b4ce3d714f3f643db4186790061fb3a9f`.
