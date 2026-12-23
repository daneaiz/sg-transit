# Trips Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app opens on Trips with no tab bar. A "Bus times" header button pushes a screen with a Nearby · Map · My stops switch.

**Architecture:** Expo Router only.
- The `(tabs)` group is replaced by a root Stack: `index` is Trips, `bus-times` holds the three existing screens behind a segmented switch, and `collection` and `stop/[code]` stay as they are.
- The screen contents move into components and are reused unchanged.

**Tech Stack:** Expo SDK 58, expo-router, React Native, Jest (jest-expo).

**Spec:** `docs/superpowers/specs/2026-12-24-trips-home-design.md`

## Global Constraints

- Exact copy:
  - Header title "Trips".
  - Header buttons "Bus times" and "Collection".
  - Bus times screen title "Bus times", with switch labels "Nearby", "Map", "My stops".
  - Collection's back button reads "Trips".
- No bottom tab bar anywhere.
- Trips behaviour is unchanged (loading state, planner, ride, result, sample link). Only its container changes.
- The Nearby, Map and My stops contents and behaviour are unchanged. In particular, any polling that paused when its tab was unfocused must pause when that part is hidden or the Bus times screen is not focused.
- No native change. The fingerprint must stay `31fd350b4ce3d714f3f643db4186790061fb3a9f` (`npx expo-updates fingerprint:generate --platform ios`), so the change ships over the air.
- The switch remembers the last part used for the app session (module state).
- Both header buttons show on Trips at all times, including during a ride and on the result screen.
- Never print or commit `.env` files. Commits end with the author model's Co-Authored-By trailer.

## Review Focus

1. Arrivals polling or the location watch running while hidden.
   - Before: the tabs unmounted or blurred these screens.
   - Now: a switch part may stay mounted. Check `useArrivals` focus handling and any `useIsFocused` / `useFocusEffect`.
2. Deep links or `router.push` calls that point at `/(tabs)/...` paths break.
3. The ride screen's `useAppActive` / focus logic, which may have depended on tab focus.

---

### Task 1: Trips home and Bus times screen

**Files:**
- Delete: `apps/mobile/src/app/(tabs)/_layout.tsx`. Move the `(tabs)` screens' content into `apps/mobile/src/components/` (for example `NearbyScreen`, `MapScreen`, `SavedScreen`, `TripsScreen`).
- Create: `apps/mobile/src/app/index.tsx` (Trips), `apps/mobile/src/app/bus-times.tsx`.
- Modify: `apps/mobile/src/app/_layout.tsx` (Stack screens: `index` titled "Trips" with the header buttons, `bus-times`, `collection`, `stop/[code]`).
- Create: `apps/mobile/src/lib/busTimesPart.ts`, which exports `type BusPart = 'nearby' | 'map' | 'saved'` and `getPart()` / `setPart()` (module state, default 'nearby'), plus a jest test.
- Update every `router.push` / `href` that references `(tabs)`.

- [ ] **Step 1:** Write a failing test for `busTimesPart`: the default is 'nearby', and set then get returns the new value.
- [ ] **Step 2:** Implement the router change and the switch.
  - Render only the selected part, so hidden parts unmount and stop polling.
  - Grep for `(tabs)`, `useIsFocused`, `useFocusEffect` and `navigation.isFocused`, and keep their behaviour correct.
- [ ] **Step 3: Verify.**
  - Run `npm test` and `npm run typecheck` at the root.
  - Run `npx expo export --platform ios` in apps/mobile.
  - Check the fingerprint is unchanged.
- [ ] **Step 4: Commit** `feat(mobile): trips is home; bus times behind one button`.
- [ ] **Step 5 (controller):** Review, merge, then run `eas update --channel preview --environment preview --platform ios --message "Trips is home"`.
