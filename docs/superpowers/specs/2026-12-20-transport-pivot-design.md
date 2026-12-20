# Transport timing app: pivot design

Date: 2026-12-20
Status: draft, owner's answers folded in; awaiting approval

## Intent

This repo is a copy of JobsMap, a Next.js + Leaflet web map of Singapore employers. We are pivoting it into a **Singapore public transport timing app**, delivered as a **React Native (Expo) mobile app** backed by the existing **Next.js server**, which becomes API-only.

The app serves two moments, and both matter:

1. **At the stop:** "When is my bus coming?" Open the app and see live arrivals for nearby or saved stops in one or two taps.
2. **Before leaving:** "Which stop, which bus, how long?" Look around the map, find stops near a place, check what's coming.

We are reusing what JobsMap already does well: the server-side OneMap integration (token renewal, address search, routing), the "keep keys on the server" API route pattern, the Vercel deployment, and the small pure-TypeScript helpers.

## Goals (v1)

- Live bus arrivals for any of Singapore's ~5,000 bus stops, from LTA DataMall `BusArrivalv2`.
- A map of bus stops using OneMap tiles, centred on the user's location when permission is given.
- **Nearby:** the closest stops to the user (or to a searched address), with their arrivals.
- **Search:** by 5-digit stop code, stop name or road, and by address or postcode (OneMap search, via the existing route).
- **Favourites:** save stops on the device; a "My stops" tab shows their arrivals at a glance.
- **MRT disruption banner** from DataMall `TrainServiceAlerts`, shown only when there is a disruption.
- Arrivals refresh on their own about every 30 s while a stop is on screen, and on pull-to-refresh.

## Non-goals (v1)

- Live MRT train arrival times. DataMall does not provide them; only alerts and crowd levels.
- Journey planning (A to B itineraries). The OneMap route API stays in the backend for a later version.
- User accounts, cloud sync of favourites, push notifications ("bus arriving" alerts).
- A web UI. The Next.js app keeps only API routes; the JobsMap pages are deleted.
- Share links and deep links (`/stop/83139`). Later version.
- App Store / Play Store release. v1 runs as an Expo development build on our own devices, built with EAS (see Builds).

## Anti-goals (failure even if it "works")

- **Any API secret in the app bundle.** The DataMall `AccountKey` and the OneMap credentials live only in server env vars. The mobile app knows only the public API base URL.
- **Every phone hitting DataMall directly** (no shared caching). That risks the key being throttled or banned.
- **Slow at the stop.** Cold open to arrivals for a saved stop should feel instant. The stop list is bundled, so no network call is needed before showing stop names.
- **Stale times shown as live.** If arrivals can't be fetched, say so and show how old the last data is. Never silently keep old minutes counting.

## Constraints

- **Next.js version in this repo (16.5) has breaking changes.** Per `AGENTS.md`, read `node_modules/next/dist/docs/` before writing route code. Existing routes (`app/api/onemap/*/route.ts`) show the working pattern.
- **DataMall:** free account key (https://datamall.lta.gov.sg), sent as the `AccountKey` header. List endpoints (`BusStops`, `BusServices`, `BusRoutes`) page 500 rows at a time with `$skip`. `BusArrivalv2` takes `BusStopCode` (and optional `ServiceNo`), returns the next 3 buses per service with ISO `EstimatedArrival`, `Load` (SEA/SDA/LSD), `Feature` (WAB) and `Type` (SD/DD/BD). Data updates about every 20 s upstream.
- **OneMap:** existing account and `lib/onemap.js` token handling. Tiles at `https://www.onemap.gov.sg/maps/tiles/Default/{z}/{x}/{y}.png` need no login. Attribution is required (as the web app does today).
- **Package manager:** npm (existing `package-lock.json`). Node 24 locally.
- **JobsMap stays live (owner's decision).** This repo is a copy whose `origin` still points at the JobsMap GitHub repo, and JobsMap's Vercel project redeploys on every push to `main`. **Before any commit of this pivot is pushed**, create a new GitHub repo for the transport app, repoint `origin` to it, and create a **new** Vercel project with root directory `apps/api` and env vars `ONEMAP_EMAIL`, `ONEMAP_PASSWORD`, `LTA_ACCOUNT_KEY`. Never push this work to the JobsMap remote.
- **The owner has a DataMall `AccountKey`** and will put it in `apps/api/.env.local` as `LTA_ACCOUNT_KEY`.
- **Hosting:** the API is on Vercel (the new project above). Each Vercel function instance has its own memory, so in-memory caches are per instance; CDN `Cache-Control` headers do the shared caching.

## Approaches considered

1. **Next.js backend + Expo app in one npm-workspaces monorepo (chosen).** Keeps the Vercel setup (in a new project) and the hidden-key routes; arrivals are cached at the CDN so traffic to DataMall stays flat as users grow; shared TS lives in one package. Cost: two things to deploy and run.
2. **Expo only, with Expo Router API routes on EAS Hosting.** One codebase, but the backend moves to a younger platform and the Vercel setup and OneMap token handling have to be rebuilt there. Rejected: more rework for no user-facing gain.
3. **Installable web app (PWA) first.** Most code reused and fastest to ship, but weaker on iOS (no proper push, less native feel). Rejected: the user wants React Native.

## Architecture

```
transport-app/
  package.json            npm workspaces: apps/*, packages/*
  apps/
    api/                  the current Next.js app, stripped to API routes; deployed to Vercel
      app/api/onemap/search/route.ts    (moved as is)
      app/api/onemap/route/route.ts     (moved from commute; kept for later)
      app/api/lta/arrivals/route.ts     NEW
      app/api/lta/alerts/route.ts       NEW
      lib/onemap.js, lib/lta.ts         server-only clients
    mobile/               NEW Expo app (TypeScript, Expo Router)
  packages/
    shared/               pure TS used by both apps: no DOM, no Node, no RN imports
      src/geo.ts          (from lib/geo.ts)
      src/mrt.ts          (from lib/mrt.ts: line colours, station codes)
      src/types.ts        BusStop, Arrival, ServiceArrivals, TrainAlert, API response types
      data/stops.json     generated bus stop list
  scripts/
    build-stops.mjs       NEW: pages DataMall BusStops, writes packages/shared/data/stops.json
```

The owner wants a stop to list **every service that calls there**, including ones with no bus due (owner's decision). So the shared data also includes a stop-to-services index built from DataMall `BusRoutes`:

```
    data/stop-services.json   { "83139": ["10", "13", "15"], ... }  generated with stops.json
```

Deleted: `components/*`, `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `app/opengraph-image.tsx`, `app/icon.svg`, `data/*`, `lib/data.ts`, `lib/names.ts`, `lib/origin.ts`, the company `types.ts`, `scripts/build-data.mjs`, `scripts/geocode.mjs`, and the Leaflet and font dependencies. Git history keeps them.

The new Vercel project's root directory is `apps/api` from the start (see Constraints). JobsMap's Vercel project is not touched.

### Backend: new routes

**`GET /api/lta/arrivals?stop=83139`**
- Validate `stop` is exactly 5 digits, else 400.
- Call `BusArrivalv2`, normalise to:
  ```ts
  type ArrivalsResponse = {
    stop: string;
    fetchedAt: string;           // ISO, server time of the DataMall call
    services: {
      service: string;           // "10", "961M"
      operator: string;          // SBST, SMRT, TTS, GAS
      next: {                    // 0–3 entries, soonest first; empty entries dropped
        eta: string;             // ISO EstimatedArrival
        load: "SEA" | "SDA" | "LSD";
        wheelchair: boolean;     // Feature === "WAB"
        type: "SD" | "DD" | "BD";
      }[];
    }[];                         // sorted by service number, natural order (2, 10, 10e, 961M)
  };
  ```
- Send ISO times, not minutes, so the app counts down locally and age is visible.
- `Cache-Control: public, s-maxage=15, stale-while-revalidate=15`. On DataMall failure: 502 with `{ error }` and `no-store`.

**`GET /api/lta/alerts`**
- Calls `TrainServiceAlerts`, returns `{ status: "normal" | "disrupted", lines: string[], message: string, fetchedAt }`.
- `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`.

**`lib/lta.ts`**: one `datamall(path, params)` helper that adds the `AccountKey` header, throws on non-200, and is used by both routes and by the stops script.

Env: add `LTA_ACCOUNT_KEY` (server only) to `.env.example`, Vercel, and the README.

### Bus stop data

`npm run stops` (in `scripts/build-stops.mjs`) pages `BusStops` until a page returns fewer than 500 rows, maps each to `{ code, name, road, lat, lng }`, sorts by code, and writes `packages/shared/data/stops.json`. The file is committed (roughly 400–500 KB) and bundled into the app, so stop names, search and "nearby" work with no network. Re-run by hand when LTA adds stops. Monthly is plenty.

The same script also pages `BusRoutes` (about 26,000 rows) and writes `packages/shared/data/stop-services.json`: each stop code mapped to the services that call there, de-duplicated and naturally sorted. Expect a few hundred KB more; keep keys and values compact (no pretty-printing).

Stop names from DataMall are already in title case ("Opp Blk 123"). Keep them as given.

### Mobile app

Expo (latest SDK at build time), TypeScript, Expo Router.

Screens (bottom tabs, plus one pushed screen):

```
[ Nearby ]  [ Map ]  [ My stops ]

Nearby        list of the 10 closest stops to you (or to a searched place),
              each with a distance and its next bus per service in a compact row.
              Search bar at top: stop code / name / road / address.
Map           OneMap tiles; stop pins appear from zoom ~16; tap a pin → stop sheet.
              "Locate me" button.
My stops      favourites in the order saved, each showing its arrivals.
              Empty state explains how to add one.

Stop screen   stop name, code, road; ★ to save; MRT alert banner if any.
              One row per service:
                 10     2 min ●   9 min ●   17 min ◐   ♿
                 13     Not operating now
              Load shown as a filled / half / outline dot; "Arr" for ≤ 1 min.
              "Updated 12 s ago"; refreshes every 30 s while focused.
```

- **All services listed:** rows come from `stop-services.json` merged with live arrivals; services with no arrivals show "Not operating now", in muted text, after the running ones. Services in arrivals but missing from the index (new routes) are still shown.
- **Map library:** MapLibre React Native (`@maplibre/maplibre-react-native`) with OneMap as a raster source. It shows OneMap tiles cleanly on both platforms with no Google/Apple basemap underneath. It needs an Expo development build (not Expo Go). *My call; see "Left to the builder" if it fights back.*
- **Location:** `expo-location`, foreground permission only, asked the first time Nearby or "Locate me" is used. If declined, Nearby shows the search bar and a prompt to search a place.
- **Favourites:** `AsyncStorage`, key `favourites`, array of stop codes.
- **Data fetching:** a small hook per endpoint (`useArrivals(stop)`, `useAlerts()`) using `fetch` and `AppState` / focus to pause polling in the background. TanStack Query is acceptable if the builder prefers it.
- **API base URL:** `EXPO_PUBLIC_API_URL` (public, not a secret), pointing at the Vercel deployment, or at the dev machine's LAN IP during development.
- **Countdown:** minutes = `ceil((eta − now) / 60 s)`; ≤ 1 shows "Arr"; negative ETAs are hidden. Re-render once a second is unnecessary; every 15 s is enough.
- **Stale data:** if a refresh fails, keep the last data, show "Couldn't update. Last updated 2 min ago" and grey out the times after 2 minutes.
- **Look:** carry over the JobsMap palette and the MRT line colours. The palette lives in `app/globals.css` (CSS variables), which this pivot deletes: extract the colour values into `packages/shared/src/theme.ts` first. Line colours come from `packages/shared/src/mrt.ts`. System font. Light and dark mode. *(Builder-check fix, my call.)*

### Search

Local first, then remote:
1. 5 digits: an exact stop code match from `stops.json`.
2. Otherwise a case-insensitive substring match on stop name and road from `stops.json` (top 8).
3. In parallel, `GET /api/onemap/search?q=` for places (top 5). Picking a place sets the Nearby origin to it.

## Builds (owner's decision: EAS)

The owner's Mac has no Xcode or Android Studio, so builds run in the cloud with **EAS Build**: install `eas-cli`, sign in with the owner's (free) Expo account, add `eas.json` with a `development` profile (`developmentClient: true`). Android: an installable APK for the owner's phone. iOS: a simulator build first; a physical iPhone needs a paid Apple Developer account, so leave that step for the owner to start when ready. The dev server (`npx expo start`) then serves JS to the installed dev build. Pick a bundle ID / package name like `sg.transportapp.dev` and tell the owner it can change before any store release.

## Testing

- `packages/shared`: unit tests (Vitest) for distance, nearest-N, search ranking and natural service-number sort.
- `apps/api`: unit tests for the DataMall-to-`ArrivalsResponse` normalisation using recorded fixture JSON (no live calls in tests), and for input validation.
- `packages/shared`: also test merging the services index with live arrivals ("Not operating now" ordering, unknown services kept).
- Mobile: manual check on an Android phone (EAS dev build) and, if available, an iOS simulator build, against the checklist in the plan. No automated UI tests in v1.
- `npm run typecheck` passes across all workspaces.

## Left to the builder

- Exact Expo SDK, Expo Router and MapLibre versions, and any config plugin setup. If MapLibre won't work cleanly with the current Expo SDK, fall back to `react-native-maps` with a OneMap `UrlTile` overlay and note it.
- Pin clustering or density limits on the map, so long as the map stays smooth with ~5,000 stops.
- Icon set, spacing and exact visual polish, within the palette above.
- Whether to keep the `commute` route name or rename it to `route`, as long as no caller breaks (there are none after the web UI is removed).
