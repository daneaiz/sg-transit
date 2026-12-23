# Trip quest: design

Status: draft for the owner's approval. Builder check done; answers folded in. Date: 2026-12-23.
Prototype (throwaway, not to be reused as code): "Bus quest prototype" artifact, https://claude.ai/artifact/UL61tavY1ftrs7LKSDvkB6

## Why

There are many bus timing apps on the App Store. This app stands apart by turning everyday public
transport trips into a personal game: you plan a trip, ride it, and collect points and badges for
the distance you travel, the places you see and the trips you finish. The collection is personal
for now: no accounts, no leaderboard.

Success: the owner rides real trips in Singapore with the app and finds collecting points and
badges fun enough to keep doing it. The existing arrival-time features keep working as they do.

## What the owner decided (from the prototype)

- **Whole trip first.** You choose a destination, the app shows the whole trip, and you start it.
  You do not start leg by leg.
- **Mixed trips.** A trip can mix bus, walking and MRT legs. Each bus or train leg starts when you
  tap "I've boarded". Walking legs need no tap.
- **View from above only.** The ride shows a map from above with the stops ahead. No 3D street view.
- **Scoring:**

  | What | Points |
  |---|---|
  | Bus distance | 5 per km |
  | MRT distance | 2 per km |
  | New stop or station (never passed before) | 3 each |
  | First ride on a bus service or MRT line | 30 |
  | Each change between vehicles | 20 |
  | Finishing the whole trip | 50 |

  Points earned before ending a trip early are kept. Only the finish bonus is lost.
- **Personal collection.** Points, level, km travelled, stops seen, badges and a trip log, all kept
  on the phone.
- **Badges** are not settled. The owner will explore them later. v1 ships the prototype's six,
  kept as data so they are easy to change: First trip, Explorer (25 stops or stations seen),
  Line rider (ride an MRT line), Bus and train (finish one trip using both), 50 km club, Regular
  (finish 5 trips).

## Goals

1. Plan a trip from where you are to any place in Singapore, and see its legs and the points it
   could earn before starting.
2. Ride the trip with a live view: map from above, stops ahead, next stop, km travelled, points so far.
3. Finish, end early, or abandon a trip, and see the points and badges earned.
4. Collection screen with totals, level, badges and trip log.
5. An active trip survives the app being closed, the phone locking, and the app restarting.

## Non-goals (v1)

- Accounts, syncing between phones, leaderboards, sharing.
- Alerts or notifications to get off (these need location tracking in the background; later).
- Switching to a different bus mid-trip than the one planned. If you take another bus, end the
  trip early (you keep what you earned).
- Live train arrival times (LTA does not publish them).
- Rewards with real value, so no fraud-proofing beyond the simple checks below.

## Anti-goals

- Must not award points for a ride the phone has no sign of: boarding needs movement (see Riding).

- Must not make the existing app worse: Nearby, Map and My stops behave as today.
- Must not drain the battery: no background location tracking.
- Must not lose a trip in progress or the collection because of a crash, a storage read failure
  or an app update.
- Points must not be farmable by sitting still: distance comes from the route, not from time.

## Constraints

- Monorepo as today: `apps/api` (Next.js on Vercel, region sin1), `apps/mobile` (Expo SDK 58,
  Expo Router, MapLibre), `packages/shared`. Keys stay on the server.
- The owner tests on an iPhone with an EAS preview build (internal distribution), where the map
  works. In Expo Go the map is not available (existing notice); the trip must still work there
  with the list view only. Prefer no new native modules. One native change is planned (the iOS location permission text),
  so the plan ends with a new preview build.
- OneMap is the route source. The existing `route()` in `apps/api/lib/onemap.js` asks OneMap's
  routing service for one weekday-morning itinerary and drops stop codes, stop positions and the
  route line. It must be extended (or a sibling written) for trips "now", with full detail.

## Approaches considered

How the app knows where you are during a ride (my call; the owner left the how to me):

1. **Taps only, position from time.** You tap "I've boarded"; the app moves you along the route
   based on the time since boarding and OneMap's leg duration. Simple and works underground,
   but drifts when the bus is slower or faster than planned.
2. **Follow the phone's location.** Snap the phone's GPS to the route. Accurate above ground, but
   fails underground and needs the app open.
3. **Both (chosen).** Use the phone's location while the app is open and the fix is good,
   snapped to the leg's route. When there is no good fix (underground, app was closed), estimate
   from time since boarding. "I'm at the next stop" corrects it by hand. Best accuracy without
   background tracking.

Where trips come from:

1. **Ask OneMap through our server (chosen).** One new API route returns full itineraries.
   The key stays on the server and responses can be cached briefly.
2. Bundle bus routes and station lists in the app and plan trips on the phone. Rejected: a large
   download and a journey planner to maintain.

Where distance comes from:

1. **OneMap's leg distance (chosen).** Each OneMap leg has a distance along the real road or track.
   Per-stop distances inside a leg come from the leg's stop positions, scaled so they add up to
   the leg distance.
2. LTA BusRoutes distances. Exact for buses but no help for trains, and needs a new dataset.

## The design

### Server: trip plans

New `GET /api/onemap/trip?from=lat,lng&to=lat,lng` in `apps/api`:

- Calls OneMap routing for **now** (current Singapore date and time), public transport, up to
  **3 itineraries**.
- Returns `{ plans: TripPlan[] }`, possibly empty. On OneMap failure: 502 with `no-store`, like the
  other routes. Cache successful answers for 60 seconds at the edge, keyed on the inputs rounded to
  4 decimals.
- Each `TripPlan`: total minutes, walk minutes, number of changes, and legs.
- Each leg: `mode` (`bus`, `mrt`, `walk`; LRT counts as `mrt`; any other mode makes the plan
  unusable and it is dropped), `service` (bus number or MRT line code such as `EW`), `towards`
  (headsign), `minutes`, `km`, the route line as an array of `[lat, lng]` (decoded from OneMap's
  encoded polyline), and `stops`: boarding stop, every intermediate stop and alighting stop, each
  with `code` (bus stop code or station code), `name`, `lat`, `lng` and `km` from the start of the leg.
- The types live in `packages/shared/src/types.ts`.

### Phone: where it lives

- A fourth tab, **Trips**, after My stops. It holds the planner when no trip is active, the ride
  view when one is, and a link to the Collection.
- The Collection is a screen pushed from the Trips tab.

### Phone: planning

- **From:** the phone's location (existing `deviceLocation`). If location is unavailable, the
  person picks a stop with the existing stop search.
- **To:** a search box using the existing `/api/onemap/search`.
- Shows up to 3 plans as cards: total minutes, leg chips (bus number, walk minutes, line colour),
  and "You could earn N pts" from the scoring rules with the person's own collection (what is new
  to them).
- Choosing a plan shows its legs in order. For the first bus leg, show live arrivals for that
  service at the boarding stop (existing arrivals API). For MRT legs show no times.
- "Start trip" saves the active trip and opens the ride view.

### Phone: riding

- State machine per leg: **waiting** (bus or train leg not yet boarded) → **riding** → **leg done**.
  Walking legs go straight to riding when reached and finish by time or by location near their end.
- "I've boarded bus N" / "I've boarded the train" moves waiting to riding. **The owner decided the
  button is only active once the vehicle is moving faster than walking speed.** While waiting, the
  app watches location (foreground only) and enables the button when:
  - speed is over 10 km/h for at least 10 seconds, and the movement started within 100 m of a bus
    leg's boarding stop or 200 m of an MRT/LRT leg's boarding station (owner chose 100 m; 200 m for
    stations is my call because stations are large). Only location fixes with accuracy of 50 m or
    better count. Or
  - for MRT/LRT legs only: the location fix is lost within 5 minutes of being within 200 m of the
    boarding station, meaning the person went underground (my call; the phone cannot measure speed
    in a tunnel).
  The leg's boarding time is set to when the movement began (or the fix was lost), not to the tap,
  so tapping late loses nothing. Until then the button shows as inactive with the hint
  "Activates once the bus starts moving" (or "...the train").
- Location off or not allowed: the button works without the check, but the trip earns no points,
  and the trip screens show "Turn on location to earn points". (My call.)
- Stop identity: bus stops by their 5-digit code; MRT/LRT stations by station name, so an
  interchange such as Paya Lebar (EW8/CC9) is one station. (My call.)
- Position: as in approach 3. Snap a good location fix (accuracy 50 m or better, under 30 s old) to
  the nearest point on the leg's route line, never moving backwards. Otherwise estimate from time
  since boarding against the leg's minutes, capped at the stop before the alighting stop (the
  estimate never completes a leg by itself). "I'm at the next stop/station" advances by one stop,
  but may put the position at most 2 stops ahead of the time estimate, so a leg cannot be tapped
  through at home. Fast-forward (development builds only) bypasses this. (My call.)
- A leg is done when the position reaches the alighting stop: by location within 100 m, or by the
  person tapping "This is my stop" (offered once the next stop is the alighting stop), which
  counts as reaching it.
- "End trip here" (always available from a menu) ends the whole trip early at the current
  position: the current leg counts stops up to the position, later legs count nothing. (My call.)
- Underground legs show the note that position is estimated.
- **Map modes (owner decided):** the ride map is freely zoomable and pannable. Two modes:
  **Follow** (default while riding): tilted about 50°, zoomed to street level, rotated so the
  direction of travel points up, marker near the bottom so the stops ahead show above it. Direction
  = the phone's course when a good fix is moving faster than 10 km/h, otherwise the route line's
  direction at the current position (works underground). **Overview**: north up, no tilt, fitted
  to the current leg with the whole trip drawn. Panning in Follow shows a "Re-centre" button.
- View: the existing MapLibre map from above, fitted to the current leg, with the whole trip
  drawn (bus legs in the app's accent colour, MRT legs in their line colour, walking legs dotted),
  stops as dots, a moving marker, labels for the next stop, the leg's last stop and the trip's end.
  In Expo Go: list only. Below the map: next stop, km travelled, points so far, the stop list with
  passed stops dimmed and new ones tagged, and buttons for Fast-forward (development builds only),
  "I'm at the next stop" and End trip.
- Toast on passing a new stop (+3) and on boarding after a change (+20).

### Phone: location permission

- Trips use foreground ("While using the app") location only. Never ask for "Always".
- Before the first iOS prompt from the Trips tab, show an in-app card explaining why: location
  is used while the app is open to detect the bus moving and which stop you're at, sent only to
  plan routes, not saved. Its "Allow location" button triggers the system prompt.
- Denied (iOS will not prompt again): a bar on the trip screens, "Location is off. Trips earn no
  points", with "Open Settings" (`Linking.openSettings()`).
- iOS Precise Location off (reduced accuracy): a similar bar asking to turn it on, since boarding
  detection needs accurate fixes.
- Set the app's own iOS permission text (`NSLocationWhenInUseUsageDescription`, via the
  expo-location config plugin). This is a native change: the plan ends with a new iOS preview
  build. Nearby and Map keep their current permission behaviour.

### Phone: notifications

- None in v1. A locked phone or closed app simply catches up on reopening (location if available,
  otherwise the time estimate). "Get off next stop" alerts are a later feature; they will need
  "Always" location and notification permission, asked only when the person turns alerts on, with
  the same explain-first card.

### Phone: finishing

- **Finish:** the last leg is done. All points including the finish bonus.
- **End early:** points for what was ridden so far; no finish bonus. The trip log shows "ended early".
- **Expire:** an active trip still open 6 hours after starting is ended early automatically, with
  the same rules as End early. Nothing already earned is lost.
- **Discard:** a trip discarded before boarding the first leg is dropped (nothing was earned).
- Plausibility check before awarding a leg in full (my call, simple): the leg must have been
  riding for at least 30% of its planned minutes, unless location confirmed reaching the alighting
  stop. Otherwise the leg counts only the stops the time estimate reached.
- **Saving:** each leg's points, km and new stops are written to the collection when that leg
  is done, not only when the trip closes, so a crash or expiry never loses a finished leg. The
  trip log entry is written when the trip closes. (My call.)
- Result screen: the points breakdown in the same rows as the scoring table, and any new badges.

### Scoring and collection

- Pure functions in `packages/shared/src/quest.ts`, tested: points for a ridden leg or trip,
  the "could earn" estimate, badges unlocked, level from points (level = floor(points / 300) + 1).
- "New" stops are judged against the collection's `seen` set plus stops already passed on this trip.
  A leg's boarding stop is added to `seen` but earns nothing; every stop after it, including the
  alighting stop, can earn the new-stop points. (My call, as in the prototype.)
- Collection data in AsyncStorage under one versioned key: points, km, seen stop/station codes,
  services and lines ridden, badges, and a trip log (destination, legs, km, points, finished or
  ended early, date). Active trip under a second key. Use the same read-before-write protection as
  favourites (`favouritesStore`): never write if the read failed.
- The Collection screen shows points, level and progress to the next level, km travelled, stops
  and stations seen, trips, badges (earned and locked) and the trip log.

## Later (not v1, but v1 must not block it)

- **Lock-screen Live Activity** (owner's idea): the active trip on the iOS lock screen and Dynamic
  Island, with an "I've boarded" button (interactive, iOS 17+) and a time-based progress bar.
  The movement check cannot run at tap time from the lock screen, so a lock-screen boarding tap
  would be confirmed later from iOS motion history (Core Motion "automotive" activity, needs
  Motion & Fitness permission). Needs a native widget extension and a new build; Android would
  get an ongoing notification with an action button instead.
  v1 keeps the way open: the active trip lives in storage independent of any screen, and boarding
  is recorded as a timestamp plus the evidence that confirmed it (movement, lost fix underground),
  so another kind of evidence can be added.
- "Get off next stop" alerts (see Notifications).
- **Open-world map style** (owner chose to do this right after v1): replace the ride map's OneMap
  raster tiles with free OpenStreetMap vector tiles (e.g. OpenFreeMap) and a custom game-like style
  with 3D buildings when tilted. Start with a throwaway look-and-feel spike of 2-3 styles on the
  owner's phone.

## Left to the builder

- Component and file breakdown inside the mobile app, styling within the app's existing theme.
- Exact OneMap response parsing, polyline decoding and the plan-dropping rules for odd itineraries.
- How "From" switches to a picked stop.
- Copy for empty states and errors, following the app's existing tone.
- The trip log's length limit (keep at least the last 200 trips).
