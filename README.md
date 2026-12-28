# Transport

A Singapore bus app. Search for a bus stop or a place, see live arrival times for every bus service that calls at the stop (services not running are marked "Not operating now"), browse stops on a map, save favourites under "My Stops", and see MRT/LRT service alerts at the top of every screen.

Live data comes from LTA DataMall; search, stations and trip plans come from OneMap (© OneMap © Singapore Land Authority), station exits from LTA and hawker centres from NEA on data.gov.sg, malls from OpenStreetMap, and maps from OpenFreeMap (© OpenMapTiles © OpenStreetMap).

The project has two parts: a small **API server** (hosts the secret keys and talks to LTA and OneMap) and the **phone app** (Android and iPhone, built with Expo).

## For the owner

These steps need your own accounts, so only you can do them. Do them in order.

### 1. Create the new GitHub repository
1. Sign in at https://github.com and click the **+** at the top right, then **New repository**.
2. Name it (for example `transport-app`). Leave "Add a README" **unticked**. Click **Create repository**.
3. Copy the address shown (it ends in `.git`) and give it to your developer/assistant to connect and upload the code. Do not reuse the JobsMap repository.

### 2. Create the new Vercel project (the API server)
1. Sign in at https://vercel.com and click **Add New… → Project**.
2. Pick the new GitHub repository from step 1 and click **Import**.
3. Under **Root Directory** click **Edit**, choose `apps/api`, and confirm. Leave the option **Include source files outside of the Root Directory in the Build Step** (it may be worded "Include files outside the root directory") turned **on**; the server needs the shared code in `packages/shared`.
4. Open **Environment Variables** and add these three (name on the left, your value on the right):
   - `ONEMAP_EMAIL` — the email of your OneMap account
   - `ONEMAP_PASSWORD` — the password of your OneMap account
   - `LTA_ACCOUNT_KEY` — your LTA DataMall AccountKey
5. Click **Deploy** and wait for it to finish (the first install takes a few minutes). Copy the address Vercel shows (like `https://transport-xxxx.vercel.app`).
6. Check it works: open `<that address>/api/lta/arrivals?stop=83139` in a browser. You should see bus arrival data, not an error.
7. Keep the address; it goes into the app as `EXPO_PUBLIC_API_URL` (see "Create a free Expo account", step 6).

### 3. Create a free Expo account and make the first Android build
1. Sign up at https://expo.dev/signup and verify your email.
2. Install Node.js (the "LTS" version) from https://nodejs.org if you don't have it.
3. Open the **Terminal** app, go to the project folder, then go into the app folder: `cd apps/mobile`.
4. Install the build tool and sign in: run `npm install -g eas-cli`, then `eas login` and enter your Expo details.
5. Run `eas init` and accept the prompts (it links the project to your account). It changes the file `apps/mobile/app.json`; have your developer commit that change.
6. Tell the app where the server is: run `eas env:set --name EXPO_PUBLIC_API_URL --value <your Vercel address> --environment development --visibility plaintext`.
7. Run `eas build -p android --profile development`. The build happens on Expo's servers and takes about 15–30 minutes.
8. When it finishes, Expo prints a link and a QR code. Open it on your Android phone, download the file and install it (allow "install from this source" if asked).
9. Start the development server so the app can load. This is a *development* build, so on the phone it shows a screen asking for a development server. On your computer, in the Terminal, from the `apps/mobile` folder:
   1. Tell the server where your API lives. Run `eas env:pull --environment development`. It saves your address from step 6 into a file called `.env.local` in `apps/mobile`. (Alternative: create a file named `.env` in `apps/mobile` containing one line, `EXPO_PUBLIC_API_URL=<your Vercel address>`.)
   2. Run `npx expo start --dev-client`.
   3. On the phone, open the app and pick the server shown (your phone and computer must be on the same Wi-Fi), or scan the QR code in the Terminal.
   4. If every stop says "Couldn't load arrivals", the app doesn't know the server's address: the file in sub-step 1 is probably missing. Create it and restart the command in sub-step 2.

   A standalone release build for everyday use is a later step.

**iPhone:** installing on a real iPhone needs a paid Apple Developer account (about US$99 per year). Without one, the iPhone build only runs in the Mac's iOS simulator (`eas build -p ios --profile development` produces a simulator build; it needs Expo's free account only).

### 4. Using Trips
Trips isn't on your iPhone yet, so you need a **new build** of the app (the wording of the location request also changed); ask your assistant to make one.

1. Open the app (it starts on **Quest**), tap **Where to?**, type where you're going, pick a route and tap **Start trip**.
2. Tap **Allow location** when asked and keep **Precise Location** on, or trips earn no XP.
3. Get on your bus or train with the app open and the screen on. Once it starts moving away, the **I've boarded…** button switches on; tap it.
4. Tap **This is my stop** when you get off. The trip finishes after your last leg. To stop early, tap **⋯**, then **End trip here**.

No destination in mind? Tap **Side quests** and pick a bus, or **Ride this bus ›** at any bus stop. Tap **I've boarded…** once it moves, and **I got off** whenever you like. You earn the same XP, without the bonus for finishing a trip.

The Quest map lights up every bus stop you collect. For bus arrivals, tap **Buses** at the bottom: switch between **Nearby**, **Map** and **My Stops**, or find a stop by name or number. During a trip, tap **Bus times** at the top.

Your XP and trips are under **Me**, at the bottom right, and your stickers are in the tab beside it.

To test from home, tap **Buses**, then **Try a sample trip** at the bottom: it plays by itself in about 2 minutes. Tap **I've boarded…** soon after it switches on; legs may finish on their own.

Your XP is saved **only on this phone**: there is no account, so deleting the app deletes it.

**Getting fixes:** after you install the next new build, most fixes arrive when you swipe the app away (swipe up from the bottom, then flick it off) and open it again (sometimes twice). You only need another new build when your assistant says the change needs one.

## For developers

### Layout
- `apps/api` — Next.js API-only server: `/api/lta/arrivals`, `/api/lta/alerts`, `/api/onemap/search`, `/api/onemap/commute`, `/api/onemap/trip`.
- `apps/mobile` — Expo (SDK 58) app using Expo Router; screens in `src/app`, components in `src/components`, hooks in `src/hooks`, pure helpers and tests in `src/lib`.
- `packages/shared` — `@transport/shared`: shared logic, theme, and the generated data `data/stops.json` and `data/stop-services.json`.
- `scripts/build-stops.mjs` — generates the stop data.
- `packages/shared/data/openstreetmap` — the roads buses take and the malls, from OpenStreetMap and under its licence (see the README there). Keep it apart from the other data. `scripts/build-roads.mjs` and `scripts/build-places.mjs` generate it.

### Environment variables
- `apps/api/.env.local` (see `.env.example`): `ONEMAP_EMAIL`, `ONEMAP_PASSWORD` (or a hand-made `ONEMAP_TOKEN`, expires in 3 days), `LTA_ACCOUNT_KEY`. Server-only; never prefix with `NEXT_PUBLIC_`.
- `apps/mobile/.env` or `.env.local` (see `.env.example`): `EXPO_PUBLIC_API_URL`. Required: the app has no default and shows errors if it is missing. `.env.local` is what `eas env:pull` writes.

### Stop data (refresh monthly)
`npm run stops` regenerates `packages/shared/data/*.json` from LTA DataMall (reads `apps/api/.env.local`). Then run `npm run roads` (about two minutes), which finds the roads for any new route; without it, new stretches show as straight lines. Commit the result. `npm run stations` does the same for train stations, from OneMap, and their exits, from data.gov.sg; run it when a line opens (about a minute), after taking its stations off `NOT_SERVED` in `scripts/build-stations.mjs`.

### Run locally
```
npm install
npm run dev -w apps/api            # API on http://localhost:3000
cd apps/mobile
EXPO_PUBLIC_API_URL=http://<computer-LAN-IP>:3000 npx expo start
```
The map library needs a custom build, so Expo Go will not work; use a development build.

### Tests and types
`npm run typecheck && npm test` (runs vitest for scripts, shared and api, and jest for mobile).

### EAS development builds
From `apps/mobile`: `eas build -p android --profile development` (APK), or `eas build -p ios --profile development` (simulator). Profiles are in `apps/mobile/eas.json`. Then `npx expo start --dev-client`.

### Deploy
Vercel project with root directory `apps/api` (keep "Include source files outside of the Root Directory" on) and the three env vars above. `apps/api/vercel.json` pins functions to Singapore (`sin1`). Verify: `curl -i <url>/api/lta/arrivals?stop=83139` returns 200 with a 15 s cache header.
