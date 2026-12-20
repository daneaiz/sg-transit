# Transport Timing App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the JobsMap copy into a Singapore bus-arrivals app: an Expo (React Native) client backed by the existing Next.js server, now API-only.

**Architecture:** npm-workspaces monorepo. `apps/api` is the current Next.js app with only API routes: the existing OneMap routes plus new LTA DataMall routes, CDN-cached. `apps/mobile` is a new Expo Router app. `packages/shared` holds pure TS logic and the generated bus-stop data, used by both.

**Tech Stack:** Next.js 16.5 (route handlers), Expo (latest SDK) + Expo Router, `@maplibre/maplibre-react-native`, `expo-location`, `@react-native-async-storage/async-storage`, Vitest, EAS Build.

**Spec:** `docs/superpowers/specs/2026-12-20-transport-pivot-design.md`. Read it before starting any task.

## Global Constraints

- **Never push to the JobsMap remote** (`github.com/daneaiz/jobsmap`). Task 0 repoints `origin`. Until the owner confirms the new remote exists, commit locally only.
- **Secrets stay on the server.** `LTA_ACCOUNT_KEY`, `ONEMAP_EMAIL` and `ONEMAP_PASSWORD` are read only in `apps/api` and `scripts/`, and are never `NEXT_PUBLIC_` or `EXPO_PUBLIC_`. The mobile app knows only `EXPO_PUBLIC_API_URL`.
- **Next.js 16.5 has breaking changes.** Before writing route code, read `node_modules/next/dist/docs/` (per `AGENTS.md`). Copy the patterns of the existing `app/api/onemap/*/route.ts`.
- **Bus stop codes are 5-character strings** (`"01012"`). Never parse them as numbers.
- **Arrivals are sent as ISO times, not minutes.** The app counts down with the device clock.
- **Cache headers:** arrivals use `public, s-maxage=15, stale-while-revalidate=15`; alerts use `public, s-maxage=60, stale-while-revalidate=120`; any failure uses `no-store` with a 502 and `{ error }`.
- **Refresh and staleness:** the app polls every 30 s while a stop is focused and pauses in the background. On a failed refresh it shows "Couldn't update. Last updated N min ago", and greys out times when the last success was more than 2 min ago.
- **Map tiles:** `https://www.onemap.gov.sg/maps/tiles/Default/{z}/{x}/{y}.png`, with OneMap attribution visible.
- **Package manager:** npm. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Stop codes with a leading zero** (`01012`, Raffles Hotel area) must keep the zero everywhere: script output, route validation, favourites, URLs. Tests are in Task 2 (`searchStops`), Task 3 (`normaliseArrivals`) and Task 4 (`toStop`).
2. **Empty NextBus slots.** DataMall returns `NextBus2`/`NextBus3` with `EstimatedArrival: ""` when no further bus is due. These must be dropped, not shown as "NaN min". Test in Task 3.
3. **Device location outside Singapore.** The iOS simulator defaults to San Francisco, and phones can be abroad. Nearby must treat this like "location unavailable" and show the search prompt, not a list of stops 13,000 km away. Test `inSingapore` in Task 2; branch in Task 8.
4. **A saved favourite that is no longer in `stops.json`** (stop removed by LTA after a data refresh) must render as "Stop 12345 (no longer listed)" with arrivals still attempted, not crash. Test `findStop` in Task 2; handled in Task 9.
5. **A DataMall list that is an exact multiple of 500 rows** must stop paging on the first empty page, not loop forever or drop the last page. Test `fetchAllPages` in Task 4.

---

## File Structure

```
package.json                         workspaces root (scripts: typecheck, test, stops)
apps/api/                            moved Next.js app
  app/api/onemap/search/route.ts     moved unchanged
  app/api/onemap/commute/route.ts    moved unchanged (kept for later journey planning)
  app/api/lta/arrivals/route.ts      NEW
  app/api/lta/alerts/route.ts        NEW
  lib/onemap.js, lib/onemap.d.ts     moved unchanged
  lib/lta.ts                         NEW DataMall client + normalisers
  test/fixtures/*.json               recorded DataMall responses
  test/*.test.ts
apps/mobile/                         NEW Expo app
  app/(tabs)/_layout.tsx, index.tsx (Nearby), map.tsx, saved.tsx
  app/stop/[code].tsx
  src/api.ts                         fetch wrappers over EXPO_PUBLIC_API_URL
  src/hooks/useArrivals.ts, useAlerts.ts, useFavourites.ts, useNow.ts
  src/components/ServiceRow.tsx, StopCard.tsx, AlertBanner.tsx, SearchBar.tsx
  app.json, eas.json
packages/shared/
  src/geo.ts, mrt.ts                 moved from lib/
  src/theme.ts                       NEW, palette from app/globals.css
  src/types.ts                       NEW
  src/stops.ts                       NEW (search, nearest, findStop)
  src/services.ts                    NEW (sort, merge, countdown)
  src/index.ts
  data/stops.json, stop-services.json  generated
  test/*.test.ts
scripts/build-stops.mjs + scripts/lib/datamall-pages.mjs
```

---

### Task 0: New remote and branch

No code. This protects JobsMap.

- [ ] **Step 1:** Ask the owner to create an empty GitHub repo for the transport app and give its URL. Do not create it yourself.
- [ ] **Step 2:** Run `git checkout -b pivot/transport`, then `git remote set-url origin <new URL>`, then `git remote -v`. Expected: both lines show the new URL and none show `jobsmap`.
- [ ] **Step 3:** If the owner hasn't given a URL yet, run `git remote remove origin` so a stray push fails. Carry on locally.

### Task 1: Monorepo restructure, delete JobsMap UI, shared package

**Files:**
- Create: `package.json` (root), `apps/api/package.json`, `packages/shared/{package.json,tsconfig.json,src/index.ts,src/theme.ts}`, `packages/shared/test/geo.test.ts`
- Move (with `git mv`): `app/api/**`, `lib/onemap.js`, `lib/onemap.d.ts`, `next.config.ts`, `tsconfig.json`, `.env.example` to `apps/api/`; `lib/geo.ts` and `lib/mrt.ts` to `packages/shared/src/`
- Delete: `components/`, `app/page.tsx`, `app/layout.tsx`, `app/globals.css` (after the next step), `app/opengraph-image.tsx`, `app/icon.svg`, `data/`, `lib/data.ts`, `lib/names.ts`, `lib/origin.ts`, `lib/types.ts`, `scripts/build-data.mjs`, `scripts/geocode.mjs`

**Interfaces:**
- Produces: package `@transport/shared`, which exports everything from `src/index.ts`. It has `distanceKm`, `formatKm` and `Point` (geo), `LINES`, `lineColor` and `LineCode` (mrt), and `theme`.
- `theme: { light: Palette; dark: Palette; accent: "#00463c"; gold: "#f5b301"; focus: "#5b12f5"; radius: 6 }` with `Palette = { bg; ink; mute; line; panel; sea }`. Take the values verbatim from the `light-dark()` pairs in `app/globals.css` lines 7–12 (light first, dark second).

- [ ] **Step 1:** Write `packages/shared/src/theme.ts` from `app/globals.css` before deleting that file.
- [ ] **Step 2:** Do the moves and deletions. In `apps/api/package.json` keep `next`, `react` and `react-dom`, and drop `leaflet`, `leaflet.markercluster`, both fonts and their `@types`. Add `@transport/shared: "*"` and devDependency `vitest`. The API needs a minimal `app/layout.tsx` only if Next 16.5 requires one for route-only apps; check the docs.
- [ ] **Step 3:** Write the root `package.json` with `"workspaces": ["apps/*", "packages/*"]` and scripts `typecheck` (`npm run typecheck --workspaces --if-present`), `test` (`npm test --workspaces --if-present`) and `stops` (`node --env-file=apps/api/.env.local scripts/build-stops.mjs`). Add `LTA_ACCOUNT_KEY=` with a comment to `apps/api/.env.example`.
- [ ] **Step 4:** Write a failing test, `packages/shared/test/geo.test.ts`:
  ```ts
  import { distanceKm, formatKm } from "../src";
  test("Raffles Place to Changi Airport ≈ 18 km", () => {
    expect(distanceKm({ lat: 1.2840, lng: 103.8514 }, { lat: 1.3644, lng: 103.9915 })).toBeCloseTo(18.0, 0);
  });
  test("formatKm", () => { expect(formatKm(0.42)).toBe("420 m"); expect(formatKm(3.21)).toBe("3.2 km"); });
  ```
  Run `npm test -w @transport/shared`. Expected: it fails because the package is not wired yet. Then wire it and get it to PASS.
- [ ] **Step 5:** Verify: `rm -rf node_modules package-lock.json && npm install`, then `npm run typecheck` and `npm run build -w apps/api`. Expected: no errors, and the build lists only `/api/onemap/search` and `/api/onemap/commute`.
- [ ] **Step 6:** Commit: `refactor: split into npm workspaces and remove JobsMap UI`.

### Task 2: Shared types and stop/service logic

**Files:**
- Create: `packages/shared/src/{types.ts,stops.ts,services.ts}`, `packages/shared/test/{stops.test.ts,services.test.ts}`, a 6-stop `packages/shared/test/fixtures/stops.json` and a matching `stop-services.json`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  type BusStop = { code: string; name: string; road: string; lat: number; lng: number };
  type StopServices = Record<string, string[]>;
  type Load = "SEA" | "SDA" | "LSD";
  type NextBus = { eta: string; load: Load; wheelchair: boolean; type: "SD" | "DD" | "BD" };
  type ServiceArrivals = { service: string; operator: string; next: NextBus[] };
  type ArrivalsResponse = { stop: string; fetchedAt: string; services: ServiceArrivals[] };
  type AlertsResponse = { status: "normal" | "disrupted"; lines: string[]; message: string; fetchedAt: string };
  type PlaceResult = { building: string; address: string; postcode: string; lat: number; lng: number };
  type ServiceRow = ServiceArrivals & { operating: boolean };
  ```
- Produces (`stops.ts`), all taking `stops: BusStop[]` as their first argument so tests can pass fixtures:
  - `inSingapore(p: Point): boolean`: lat between 1.1 and 1.5, lng between 103.5 and 104.2 (the same bounds as `apps/api/app/api/onemap/commute/route.ts`).
  - `nearestStops(stops, from: Point, n = 10): (BusStop & { km: number })[]`
  - `searchStops(stops, query: string, limit = 8): BusStop[]`: trims the query. A 5-digit query returns the exact code match only. Otherwise it does a case-insensitive substring match on name, then road, with name matches first.
  - `findStop(stops, code: string): BusStop | undefined`
- Produces (`services.ts`):
  - `compareService(a: string, b: string): number`: services with a leading number sort first, by the number and then by suffix alphabetically (`2 < 10 < 10e < 961 < 961M`). Services without a leading number (`CT8`, `NR1`) come after, alphabetically.
  - `mergeServices(live: ServiceArrivals[], scheduled: string[] | undefined): ServiceRow[]`: operating rows (in `live` with ≥1 `next`) come first, sorted with `compareService`. Then come not-operating rows (in `scheduled` but not live, `next: []`, `operator: ""`), also sorted. Live services missing from `scheduled` are kept.
  - `minutesUntil(eta: string, now: number): number | null`: returns `null` if `eta` is in the past; otherwise `Math.ceil((eta − now) / 60000)`.
  - `etaLabel(eta: string, now: number): string | null`: returns `null` if past, `"Arr"` if ≤ 1 minute, otherwise `"N min"`.

- [ ] **Step 1:** Write the failing tests. They must include at least:
  ```ts
  expect(searchStops(stops, " 01012 ").map(s => s.code)).toEqual(["01012"]);
  expect(searchStops(stops, "1012")).toEqual([]);            // 4 digits: no code match, and no name contains "1012"
  expect(findStop(stops, "99999")).toBeUndefined();
  expect(inSingapore({ lat: 37.785, lng: -122.406 })).toBe(false);   // simulator default
  expect(inSingapore({ lat: 1.3521, lng: 103.8198 })).toBe(true);
  expect(nearestStops(stops, here, 2).map(s => s.code)).toEqual([/* the two closest fixture codes */]);
  expect(["961M","10e","NR1","2","10","CT8","961"].sort(compareService)).toEqual(["2","10","10e","961","961M","CT8","NR1"]);
  expect(mergeServices([{ service: "10", operator: "SBST", next: [nb] }, { service: "999", operator: "SMRT", next: [nb] }], ["13", "10"]).map(r => [r.service, r.operating]))
    .toEqual([["10", true], ["999", true], ["13", false]]);
  const now = Date.parse("2026-12-20T08:00:00+08:00");
  expect(etaLabel("2026-12-20T08:00:40+08:00", now)).toBe("Arr");
  expect(etaLabel("2026-12-20T08:04:10+08:00", now)).toBe("5 min");
  expect(etaLabel("2026-12-20T07:59:30+08:00", now)).toBeNull();
  ```
- [ ] **Step 2:** Run `npm test -w @transport/shared`. Expected: FAIL (the modules don't exist yet).
- [ ] **Step 3:** Implement the three files and export them from `index.ts`.
- [ ] **Step 4:** Run the tests again. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(shared): stop search, nearest stops, service sort and countdown`.

### Task 3: DataMall client and API routes

**Files:**
- Create: `apps/api/lib/lta.ts`, `apps/api/app/api/lta/arrivals/route.ts`, `apps/api/app/api/lta/alerts/route.ts`, `apps/api/test/{lta.test.ts,arrivals.route.test.ts}`, `apps/api/test/fixtures/{arrival-83139.json,arrival-01012-sparse.json,alerts-normal.json,alerts-disrupted.json}`, `apps/api/vitest.config.ts`

**Interfaces:**
- Consumes: the `ArrivalsResponse`, `AlertsResponse` and `compareService` types and function from `@transport/shared`.
- Produces:
  - `datamall(path: string, params?: Record<string, string>): Promise<any>`. It calls `https://datamall2.mytransport.sg/ltaodataservice/<path>` with headers `AccountKey: process.env.LTA_ACCOUNT_KEY` and `accept: application/json`. It throws `Error("DataMall <path> failed (<status>)")` on a non-200, and throws if the key is unset. **Check the current base URL and the BusArrival path (`v3/BusArrival` vs `BusArrivalv2`) in the DataMall API user guide before coding.**
  - `normaliseArrivals(raw: any, fetchedAt: string): ArrivalsResponse`. It drops `NextBus*` entries whose `EstimatedArrival` is `""`, maps `Feature === "WAB"` to `wheelchair`, and sorts services with `compareService`.
  - `normaliseAlerts(raw: any, fetchedAt: string): AlertsResponse`. Status 1 means `"normal"` and status 2 means `"disrupted"`. `lines` comes from `AffectedSegments[].Line`, de-duplicated, and `message` comes from the first `Message[].Content`, or `""`.
  - `GET /api/lta/arrivals?stop=NNNNN` returns an `ArrivalsResponse`; `GET /api/lta/alerts` returns an `AlertsResponse`. Both use the headers in Global Constraints.

- [ ] **Step 1: Record fixtures.** Once with the real key: `curl -H "AccountKey: $LTA_ACCOUNT_KEY" ".../BusArrival?BusStopCode=83139"` saved as `arrival-83139.json`. Hand-edit a copy for stop `01012` with one service whose `NextBus2` and `NextBus3` have empty `EstimatedArrival`. Write both alert fixtures by hand from the DataMall user guide's examples.
- [ ] **Step 2: Write the failing tests.**
  ```ts
  const r = normaliseArrivals(sparse, "2026-12-20T00:00:00Z");
  expect(r.stop).toBe("01012");
  expect(r.services[0].next).toHaveLength(1);
  expect(r.services.map(s => s.service)).toEqual([...r.services.map(s => s.service)].sort(compareService));
  expect(normaliseAlerts(disrupted, t)).toMatchObject({ status: "disrupted", lines: ["NEL"] });   // match fixture
  // route, with fetch stubbed via vi.stubGlobal:
  expect((await GET(req("?stop=8313"))).status).toBe(400);
  expect((await GET(req("?stop=abcde"))).status).toBe(400);
  const ok = await GET(req("?stop=01012")); expect(ok.status).toBe(200);
  expect(ok.headers.get("cache-control")).toBe("public, s-maxage=15, stale-while-revalidate=15");
  // upstream 500:
  const bad = await GET(req("?stop=83139")); expect(bad.status).toBe(502); expect(bad.headers.get("cache-control")).toBe("no-store");
  ```
- [ ] **Step 3:** Run `npm test -w apps/api`. Expected: FAIL.
- [ ] **Step 4:** Implement `lta.ts` and the two routes. Log the error on the server with `console.error`, as the OneMap routes do.
- [ ] **Step 5:** Run the tests again. Expected: PASS. Then run `npm run dev -w apps/api` and `curl localhost:3000/api/lta/arrivals?stop=83139`. Expected: real JSON with ISO `eta` values.
- [ ] **Step 6:** Commit: `feat(api): LTA DataMall arrivals and train alerts routes`.

### Task 4: Bus stop and stop-services data script

**Files:**
- Create: `scripts/lib/datamall-pages.mjs`, `scripts/build-stops.mjs`, `scripts/test/datamall-pages.test.mjs` (run by the root `vitest`), `packages/shared/data/stops.json`, `packages/shared/data/stop-services.json`

**Interfaces:**
- Produces:
  - `fetchAllPages(fetchPage: (skip: number) => Promise<any[]>): Promise<any[]>`. Steps `$skip` by 500 and stops on the first page with fewer than 500 rows, including an empty page.
  - `toStop(row): BusStop`, which keeps `BusStopCode` as a string.
  - `buildStopServices(routes: any[]): StopServices`. De-duplicates the routes and sorts each list with `compareService`.
  - Both JSON files are written minified, and `stops.json` is sorted by code.
  - `@transport/shared` exports `stops: BusStop[]` and `stopServices: StopServices`, loaded from these files.

- [ ] **Step 1:** Write the failing tests:
  ```js
  // 1000 rows, then an empty page → exactly 3 calls, 1000 rows
  // 1000 rows, then 37 → exactly 3 calls, 1037 rows
  expect(toStop({ BusStopCode: "01012", Description: "Hotel Grand Pacific", RoadName: "Victoria St", Latitude: 1.29684, Longitude: 103.85253 }).code).toBe("01012");
  expect(buildStopServices([{ BusStopCode: "01012", ServiceNo: "7" }, { BusStopCode: "01012", ServiceNo: "7" }, { BusStopCode: "01012", ServiceNo: "2" }])).toEqual({ "01012": ["2", "7"] });
  ```
- [ ] **Step 2:** Run the tests. Expected: FAIL. Implement until they pass.
- [ ] **Step 3:** Run `npm run stops`. Expected: it logs roughly 5,000 stops and roughly 26,000 route rows. Check that `stops.json` has a code `"01012"`, and that the combined size of both files is under 1 MB.
- [ ] **Step 4:** Export `stops` and `stopServices` from `@transport/shared`, then run `npm run typecheck`.
- [ ] **Step 5:** Commit: `feat: bus stop and stop-services data from DataMall`.

### Task 5: Expo app scaffold, EAS, API client and favourites

**Files:**
- Create: `apps/mobile/` via `npx create-expo-app@latest apps/mobile` (TypeScript, Expo Router template). Remove the example screens. Also `eas.json`, `src/api.ts`, `src/hooks/{useArrivals,useAlerts,useFavourites,useNow}.ts`, `.env.example` (`EXPO_PUBLIC_API_URL=http://<LAN-IP>:3000`)
- Modify: `apps/mobile/app.json` (name "Transport", slug, `ios.bundleIdentifier` and `android.package` set to `sg.transportapp.dev`, plugins `expo-location` and the MapLibre config plugin)

**Interfaces:**
- Consumes: `ArrivalsResponse` and `AlertsResponse` from Task 3; `PlaceResult` from Task 2.
- Produces:
  - `api.arrivals(code: string): Promise<ArrivalsResponse>`, `api.alerts(): Promise<AlertsResponse>` and `api.searchPlaces(q: string): Promise<PlaceResult[]>`. They throw on non-OK.
  - `useArrivals(code: string): { data?: ArrivalsResponse; error?: Error; lastSuccess?: number; refresh(): Promise<void> }`. Polls every 30 s while the screen is focused (`useFocusEffect`) and the app is active (`AppState`). Refetches right away when either becomes true again, and keeps `data` when a refresh fails.
  - `useAlerts(): AlertsResponse | undefined`. Polls every 60 s while the app is active.
  - `useFavourites(): { codes: string[]; isSaved(code): boolean; toggle(code): void }`. Uses AsyncStorage key `favourites`, keeps the order saved, and appends new codes at the end.
  - `useNow(intervalMs = 15000): number`
- Metro must resolve `@transport/shared` from the workspace. Recent Expo SDKs auto-configure monorepos; confirm this, and add a `metro.config.js` only if needed.

- [ ] **Step 1:** Scaffold the app and add the dependencies with `npx expo install`: `expo-location`, `@react-native-async-storage/async-storage` and `@maplibre/maplibre-react-native`.
- [ ] **Step 2:** Write the `api.ts` and hook files. Unit-test `useFavourites`'s toggle and ordering logic as a pure reducer, `favouritesReducer(codes, code) → codes`, in `src/hooks/favourites.test.ts` with the Expo `jest-expo` preset. Expected: FAIL, then PASS.
- [ ] **Step 3:** Run `npm i -g eas-cli`, then have the owner run `eas login` (their account). Run `eas build:configure`, and add a `development` profile with `developmentClient: true`, `android.buildType: "apk"` and `ios.simulator: true`.
- [ ] **Step 4:** Run `eas build -p android --profile development`. Expected: a build URL. The owner installs the APK, runs `npx expo start` with `EXPO_PUBLIC_API_URL` set, and the app opens to the empty tabs.
- [ ] **Step 5:** Run `npm run typecheck`. Expected: PASS. Commit: `feat(mobile): Expo app scaffold, API client and favourites`.

### Task 6: Stop screen

**Files:** create `apps/mobile/app/stop/[code].tsx`, `src/components/{ServiceRow,AlertBanner}.tsx`

**Interfaces:**
- Consumes: `useArrivals`, `useAlerts`, `useFavourites` and `useNow` (Task 5); `findStop`, `stops`, `stopServices`, `mergeServices` and `etaLabel` (Tasks 2 and 4); `theme`.
- Produces: the route `/stop/[code]`, and `<ServiceRow row: ServiceRow now: number stale: boolean />` and `<AlertBanner />`, which renders nothing when the status is `"normal"`. Otherwise it shows `message` with one badge per affected line, coloured with `lineColor`. DataMall's line codes (`NSL`, `NEL`, …) are mapped to the 2-letter codes in `mrt.ts` by their first two letters.

What the screen shows:
- **Header:** stop name, then the code and road, and a ★ toggle. If `findStop` returns `undefined`, the title reads "Stop {code} (no longer listed)".
- **Rows:** `mergeServices(data.services, stopServices[code])`.
- **Times:** each `etaLabel` (nulls dropped), with load shown as a filled ● for SEA, half ◐ for SDA and outline ○ for LSD, and ♿ if any next bus is wheelchair-accessible. Not-operating rows read "Not operating now" in the `mute` colour.
- **Footer:** "Updated N s ago", counted from `lastSuccess`. When `error` is set it reads "Couldn't update. Last updated N min ago", and `stale = now − lastSuccess > 120000` greys out the times.
- **Refresh:** pull-to-refresh calls `refresh()`.

- [ ] **Step 1:** Build the screen.
- [ ] **Step 2:** Manual check against the real API on the Android dev build, on stop `83139` and on a stop at night. Turn on airplane mode for more than 2 min: the times grey out and the message shows. Open `/stop/99999`: the "no longer listed" title appears, with no crash.
- [ ] **Step 3:** Typecheck, then commit: `feat(mobile): stop screen with live arrivals`.

### Task 7: Search

**Files:** create `apps/mobile/src/components/SearchBar.tsx`

**Interfaces:**
- Consumes: `searchStops` and `api.searchPlaces`.
- Produces: `<SearchBar onPickStop(code: string) onPickPlace(p: PlaceResult) />`. Shows local stop results (top 8) right away. In parallel, with a 300 ms debounce and only for queries of 2 to 80 characters (the route's limits), it shows up to 5 places under a "Places" heading. A failed place search hides that section quietly.

- [ ] **Step 1:** Build the component.
- [ ] **Step 2:** Manual check: "01012" gives one stop; "orchard" gives stops and places; "238823" (a postcode) gives a place.
- [ ] **Step 3:** Commit: `feat(mobile): stop and place search`.

### Task 8: Nearby tab

**Files:** create `apps/mobile/app/(tabs)/index.tsx`, `src/components/StopCard.tsx`

**Interfaces:**
- Consumes: `nearestStops`, `inSingapore`, `SearchBar`, `useArrivals` and `expo-location`.
- Produces: `<StopCard stop: BusStop km?: number />`. It shows the stop name, the distance and, for each operating service, the next `etaLabel` on one compact line, and opens `/stop/[code]` when tapped.

Behaviour:
- The origin is the picked place if there is one, otherwise the device location, otherwise none.
- Ask for foreground permission on first use.
- If permission is denied, the location fails, or `!inSingapore(location)`, treat it as no origin. Show the search bar and the text "Search for a stop or place to see buses nearby."
- With an origin, list `nearestStops(stops, origin, 10)`. A chip shows the picked place's name with ✕ to return to the device location.

- [ ] **Step 1:** Build the tab.
- [ ] **Step 2:** Manual check: real location in Singapore gives 10 stops with distances. An emulator location of San Francisco shows the search prompt. Picking a postcode lists stops near it.
- [ ] **Step 3:** Commit: `feat(mobile): nearby stops`.

### Task 9: My stops tab

**Files:** create `apps/mobile/app/(tabs)/saved.tsx`

- [ ] **Step 1:** List the `useFavourites().codes` in order as `StopCard`s. When `findStop` is undefined, build a minimal card that says "Stop {code} (no longer listed)". The empty state reads "Tap ★ on a stop to keep it here."
- [ ] **Step 2:** Manual check: save 3 stops, kill the app, and reopen. The same 3 show in the same order. Unsave one from its stop screen and it disappears.
- [ ] **Step 3:** Commit: `feat(mobile): my stops`.

### Task 10: Map tab

**Files:** create `apps/mobile/app/(tabs)/map.tsx`

**Interfaces:**
- Consumes: `stops`, `expo-location` and `@maplibre/maplibre-react-native`.
- Produces: a map with an inline style made of one raster source, the OneMap tile URL above with `tileSize: 256`, `minzoom: 11` and `maxzoom: 19`, and a "© OneMap © Singapore Land Authority" attribution.

Behaviour:
- Stops are drawn as a GeoJSON `ShapeSource` + `CircleLayer` with `minZoomLevel: 16`, not as React markers, so ~5,000 points stay smooth.
- Tapping a feature opens a bottom sheet with the stop's name and code, and "View arrivals" goes to `/stop/[code]`.
- A "Locate me" button flies to the device location, if it is in Singapore; otherwise to Singapore's centre (1.3521, 103.8198) at zoom 11.
- **Fallback:** if MapLibre won't build with the current Expo SDK, use `react-native-maps` with `UrlTile`. Write that in the commit message and tell the owner.

- [ ] **Step 1:** Build the tab.
- [ ] **Step 2:** Manual check: zoom into Orchard and the stop dots appear. Tap one, then "View arrivals", and the correct stop opens. Panning feels smooth.
- [ ] **Step 3:** Commit: `feat(mobile): stop map on OneMap tiles`.

### Task 11: Theme, alerts everywhere, README and deploy handover

**Files:** modify the tabs layout, `README.md` (rewrite), `apps/api/.env.example` and `apps/mobile/.env.example`

- [ ] **Step 1:** Apply `theme` light and dark via `useColorScheme` in every screen, and put `<AlertBanner />` at the top of the three tabs as well as the stop screen.
- [ ] **Step 2:** Rewrite the README. Cover what the app is, the workspace layout, env vars for each app, `npm run stops` (refresh monthly), running the API and the app, EAS dev builds, and the new Vercel project (root `apps/api`; env `ONEMAP_EMAIL`, `ONEMAP_PASSWORD` and `LTA_ACCOUNT_KEY`).
- [ ] **Step 3:** Hand the deploy over to the owner. They create the new Vercel project, add the env vars and deploy. Then point `EXPO_PUBLIC_API_URL` at the Vercel URL and check that `curl <url>/api/lta/arrivals?stop=83139` returns 200 with the 15 s cache header.
- [ ] **Step 4:** Final checks: `npm run typecheck && npm test` passes, and the Review Focus manual checks in Tasks 6–10 pass on the Android dev build. Run `eas build -p ios --profile development` for the simulator if the owner wants it.
- [ ] **Step 5:** Commit: `docs: README for transport app; theme and alert banner`. Push only to the new remote, and only with the owner's go-ahead.
