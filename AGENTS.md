# Stride App — Agent Guide

Expo SDK 58 + Expo Router 58 app for runners (Luanda, Angola).

## Quick start

```bash
pnpm install        # pnpm, not npm (hoisted linker)
pnpm start          # expo start
pnpm android        # expo run:android (native build)
pnpm ios            # expo run:ios
pnpm web            # expo start --web

# ALWAYS install deps with `pnpm expo install` (NOT `pnpm add`) to get the
# version compatible with our Expo SDK 58 — pnpm add can pull the wrong SDK.
```

## Verify

```bash
pnpm lint           # eslint src
pnpm format         # prettier --write "src/**/*.{js,jsx,ts,tsx}"
pnpm test           # jest (jest-expo + RNTL)
pnpm db:types       # regenerate Supabase types from the remote schema
```

Run `lint -> typecheck -> test` in order. There is no typecheck script; run `pnpm tsc --noEmit` (the project typechecks cleanly since commit `790920e`).

Single test: `pnpm test -- src/features/home/__tests__/HomeScreen.test.tsx`

## Routing & auth

File-based routing in `src/app/`:

| Group          | Gating                                                    | Purpose                                                    |
| -------------- | --------------------------------------------------------- | ---------------------------------------------------------- |
| `(marketing)/` | Public                                                    | Splash, onboard-1..4, login, signup                        |
| `(setup)/`     | Signed in, onboarding incomplete                          | know-you, frequency, schedule, level, permissions, welcome |
| `(app)/`       | Signed in, onboarding complete, then `permissionsHandled` | `permissions` (catch-up screen for older accounts)         |
| `(tabs)/`      | Signed in, onboarding complete (see caveat)               | home, map, challenges, history                             |

Auth guard: `src/app/_layout.tsx` (ClerkProvider + AuthGuard). Onboarding gating in `(setup)/_layout.tsx` and `(app)/_layout.tsx`. Flags live in Clerk `unsafeMetadata`: `onboardingComplete`, `permissionsHandled`.

**Caveats (known, not yet fixed):**

- `(tabs)/` is a sibling of `(app)/`, not inside it, so the `(app)/_layout.tsx` checks do not wrap the tabs. The root `AuthGuard` only redirects signed-out users away from `(setup)` and `(app)`, not from `(tabs)`.
- `(tabs)/_layout.tsx` declares a `profile` screen, but `src/app/(tabs)/profile.tsx` does not exist yet.

Entry point: `expo-router/entry` (set in `package.json` `"main"`). Root `src/app/index.tsx` redirects to `/(marketing)/splash` and must exist; without it the app shows a blank screen.

## Architecture

- **Feature-sliced**: `src/features/[name]/` with `screens/`, `hooks/`, `components/`, `api/`, `types/`, `store/`, `__tests__/`
- **MVVM**: screens are presentational and delegate logic to `use[Feature]ViewModel` hooks (`.tsx` when the view model returns JSX renderers)
- **Shared UI**: `src/components/` (Button, BackButton, Text, Screen, Card, Avatar, Badge, Header, Modal (gorhom bottom sheet), Spinner, Toast, TextInput, DateField, OptionField, EmptyState, ChallengeCard, RunHistoryCard, `onboarding/OnboardSlide`)
- **Widgets**: `src/widgets/` for self-contained feature composites (`api/`, `hooks/`, `ui/`, `types.ts`): WeeklyRunsResume, NearbyChallenges, RecentRuns, CurrentWeekView
- **State**: Zustand (`src/store/`, plus feature stores), server state via TanStack React Query
- **Backend**: Supabase, with Clerk as the identity provider. See [Backend (Supabase)](#backend-supabase).
- **Legacy API**: Axios `src/services/api/client.ts` (`EXPO_PUBLIC_API_URL`) points at a host that does not exist. It is being replaced by Supabase; do not add new calls to it.
- **Run tracking**: `src/features/map/run/` (`RunSession` store, `runHistoryStore` persisted to AsyncStorage) + `src/tasks/locationTask.ts` (expo-task-manager background task)
- **Theme**: `src/theme/` — `tokens.ts` (light/dark colors, spacing, radii, typography) + `ThemeProvider.tsx` (React Context, follows system scheme)

## Backend (Supabase)

Clerk owns identity, Supabase owns data. The integration uses Supabase **third-party auth** with Clerk as the provider. The Clerk "Supabase JWT template" is deprecated; do not use it.

- **Client**: `src/services/supabase/client.ts`. It has `persistSession: false`, and its `accessToken` callback returns the Clerk session token.
- **Token bridge**: `SupabaseAuthBridge` (mounted in `src/app/_layout.tsx` inside `ClerkProvider`) registers Clerk's `getToken` with the client.
- **Data modules**: `src/services/supabase/*.ts` (currently `profiles.ts` → `upsertProfile`, called when onboarding completes).
- **Env**: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` (anon key, never the service role key). The client throws at import if either is missing.
- **Types**: `src/services/supabase/database.types.ts` is generated; never edit it by hand. Regenerate with `pnpm db:types` after every schema change. The client is typed with `createClient<Database>`. The file is excluded from ESLint and Prettier.

### Schema changes (migrations)

- Project ref `rmlscvcuhcrqgihsqvwo` (`stride-app`, Postgres 17). The CLI is a devDependency (`pnpm supabase ...`) and is linked to this project. Config: `supabase/config.jsonc`.
- **Every schema change is a migration** in `supabase/migrations/<version>_<name>.sql`, committed to git. Never change the schema by hand in the dashboard SQL editor.
- Applying a change: apply it through the Supabase MCP `apply_migration`, then save the same SQL locally under the version that `list_migrations` reports. Alternatively write the file and run `pnpm supabase db push`. Either way, confirm with `pnpm supabase migration list --remote` that local and remote match.
- Pass `--remote` to CLI commands. Commands that need Docker (`db dump`, local stack) must run from a shell that has the `docker` group.
- **Baseline:** `20261206000000_baseline_schema` is a dump of the schema that was created by hand before migrations were tracked (it adds the `citext`/`postgis` extensions the dump omits). It is marked applied remotely via `migration repair`; never push it. It contains no data, so the 10 seeded `areas` rows are not recreated on a fresh database.
- Known advisor warnings that cannot be fixed from our role, because PostGIS objects are owned by `supabase_admin`: `spatial_ref_sys` has RLS disabled (it is read-only to everyone) and `st_estimatedextent` is `security definer`. `refresh_challenge_placements` is intentionally callable by `authenticated`.

### Schema rules

- Every user id column is `text` (Clerk ids look like `user_2xK9...`), **never `uuid`**.
- **Never use `auth.uid()`** in RLS: it casts `sub` to uuid and errors on Clerk ids. Use `public.current_user_id()` (`auth.jwt()->>'sub'` as text).
- Policies are `to authenticated`; there is no anonymous read path.
- Aggregates (e.g. area `feedback_count`, average rating) are maintained by `security definer` triggers so they see all rows under RLS.
- Extensions: `postgis`, `citext`. `areas` is seeded with the 10 Luanda communes.

### Migration status

All React Query hooks still use `getMock*()` as their `queryFn`, with `placeholderData` pointing at the same mocks. Migrate bottom-up:

1. Replace each `api/fetch*.ts` module with Supabase queries (typed rows → existing UI types).
2. Point hooks/view models at the real fetchers. Keep or remove `placeholderData` deliberately, because it masks real data on first render.
3. Move writes that are local today (`runHistoryStore` runs, Clerk-metadata profile fields) to Supabase.
4. Delete `src/services/api/client.ts` and `EXPO_PUBLIC_API_URL` once nothing uses them.

Local working docs (gitignored, never commit): `docs/SCHEMA.md` (full schema + RLS), `docs/SUPABASE_MIGRATION.md` (file-by-file migration map).

## Path aliases

Configured in `tsconfig.json` + `babel.config.js` (via `babel-plugin-module-resolver`) + `jest.config.js` (`moduleNameMapper`). Keep all three in sync when adding one:

`@components` `@screens` (→ `src/features/`) `@hooks` `@widgets` `@store` `@utils` `@api` (→ `src/services/api/`) `@assets` `@illustrations`

`src/*` exists only in `tsconfig.json` and `jest.config.js`, not Babel, so prefer the `@` aliases.

## Styling

- **NativeWind v4** (Tailwind via `className`) + **StyleSheet API** coexist
- **ThemeProvider** React Context for dynamic values
- **`cn()`** utility (`clsx` + `tailwind-merge`) in `src/utils/cn.ts`
- Fonts: `DaysOne_400Regular` (`font-title`), InstrumentSans variants (`font-sans`, `font-sans-md`, `font-sans-semi`, `font-sans-bold`)
- Custom `Text` component with `variant` prop (`title-xl`…`title-xs`, `body-lg`, `body`, `body-sm`, `label`, `button`)

## Map stack (react-native-maps)

The map uses **`react-native-maps`**, which replaced `@maplibre/maplibre-react-native` in commit `ca7d6f4`, so the app runs in **Expo Go** (day-to-day testing is on an iPhone 12 mini). MapLibre is not in Expo Go's module set. Keep map code Expo Go–compatible until the production renderer decision is made. See `docs/PROD_BUILD.md`.

| Layer         | Library                               | Purpose                                                                   |
| ------------- | ------------------------------------- | ------------------------------------------------------------------------- |
| Map renderer  | `react-native-maps`                   | Apple MapKit on iOS, Google Maps on Android; markers, polygons, polylines |
| Routes/search | OSRM (`router.project-osrm.org`)      | Route calculation, geocoding (`src/services/map/osrmClient.ts`)           |
| GPS           | `expo-location` + `expo-task-manager` | Foreground + background location tracking                                 |
| Animations    | `react-native-reanimated`             | Smooth UI during tracking, transitions                                    |

Renderer limitations to keep in mind:

- `customMapStyle` (the `DARK_MAP_STYLE` in `MapView.tsx`) only applies on Android/Google. iOS MapKit ignores it.
- There are no GeoJSON source/layer APIs. Overlays are `Polygon` / `Polyline` / `Marker` components.
- Start-run camera pitch was dropped for Expo Go. Restore it with `animateCamera` for production.

### Map architecture

- **`src/features/map/`** — `screens/`, `hooks/` (`useMapViewModel`, `useRunTracking`, `useMapLayers`, lazy `use*Data`), `components/` (layers, run controls, bottom sheets), `run/` (run session + history stores), `store/locationStore.ts`
- **`src/components/map/`** — reusable map elements (MapView wrapper, MapMarker, AreaOverlay, RouteLine, UserLocationDot, PermissionGate)
- **`src/services/map/`** — OSRM client
- Map overlays (area ratings, challenges, routes, records) are separate component layers toggled from `MapLayersBottomSheet` via `useMapLayers`.
- `import '../tasks/locationTask'` in `src/app/_layout.tsx` registers the background task at app entry. **Do not remove it**: background wake-ups need it registered at launch.
- Run tracking tries `Location.startLocationUpdatesAsync` and falls back to `watchPositionAsync` (foreground only) when background updates are unavailable, e.g. in Expo Go or when the user denied "Always". **Keep this fallback.**
- Changes to `app.json` must be committed.

### Permission UX

1. Permissions are requested **during onboarding** in `(setup)/permissions.tsx`: foreground location, then background location, then notifications (Android 13+). Each step can be skipped.
2. Accounts that finished onboarding before this screen existed are sent to `(app)/permissions.tsx`. Both screens set `unsafeMetadata.permissionsHandled`.
3. If a permission is denied, show an explanation + "Open Settings" (`Linking.openSettings`). Never fail silently. `PermissionGate` still wraps the map as a fallback.
4. Background location is soft-required: Start Run is not blocked without it.
5. Permission state is kept in Zustand (`useLocationStore`) to avoid re-prompting on tab switches.

## Key dependencies

| Purpose    | Library                                                                                 |
| ---------- | --------------------------------------------------------------------------------------- |
| Auth       | `@clerk/expo` + `expo-secure-store` (token cache: `@clerk/expo/token-cache`)            |
| Backend    | `@supabase/supabase-js` (Clerk third-party auth)                                        |
| Navigation | `expo-router` (SDK 58), typed routes enabled                                            |
| State      | `zustand` + `@tanstack/react-query`                                                     |
| Storage    | `@react-native-async-storage/async-storage` (run history; MMKV planned for production)  |
| Charts     | `react-native-gifted-charts`                                                            |
| Animations | `react-native-reanimated` v4 + `react-native-worklets` + `react-native-gesture-handler` |
| Sheets     | `@gorhom/bottom-sheet` v5                                                               |
| Pickers    | `@react-native-community/datetimepicker`                                                |
| Map        | `react-native-maps`, `expo-location`, `expo-task-manager`, OSRM (HTTP)                  |

Core versions: Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6. Import Clerk from `@clerk/expo`, never `@clerk/clerk-expo`.

## Environment

- Node 22 (`.nvmrc`)
- pnpm (`.npmrc` with `approve-builds=true` for native deps)
- EAS project ID: `575739ba-94aa-48e9-bc6a-0251f70cde94`
- Scheme: `strideapp`, deep link: `strideapp://`, `https://strideapp.com`
- `.env.local` required (template in `.env.example`): `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`; `EXPO_PUBLIC_API_URL` is legacy (axios client, being removed)
- `.env` for EAS builds: `API_URL`, `GOOGLE_MAPS_API_KEY` (needed if production uses the Google provider for react-native-maps), `STORAGE_KEY`
- `.env*` files gitignored. `.cursor/`, `.cursorrules` also gitignored (use `.agents/` + `AGENTS.md`)

## EAS

```bash
pnpm eas:build:dev    # eas build --profile development --platform android
pnpm eas:update:dev   # eas update --profile development --environment development --branch development
```

Profiles: `development` (dev client), `preview` (internal), `production` (auto-increment).

## Testing quirks

- **`jest.config.js`**: `jest-expo` preset + path-alias `moduleNameMapper` + `transformIgnorePatterns`. When a new ESM dependency breaks tests, add it to the `transformIgnorePatterns` allowlist (as was done for `standard-navigation`).
- **No jest setup file**: mock Clerk, Supabase, and native modules per test file
- **MSW** is a devDependency but not configured
- **Maestro** E2E flows in `.maestro/` (auth-flow, onboarding, setup-onboarding, tab-navigation, home, map, challenges, history)
- if its a minor feature or component there's no need to create a test for it

## Commit policy

Never commit, amend, push, or create PRs unless the user explicitly asks. Stage files only when told. Ask before any git write operation.

**Never bundle all changes into a single commit.** Group related files by their logical concern and create separate commits — each with a comprehensive message describing what the files implement, fix, or refactor.

## Pre-commit

Husky v9. Running `pnpm lint-staged` on staged `*.{js,jsx,ts,tsx}` (eslint --fix + prettier --write) and `*.{json,css,md}` (prettier --write).

## Auth gotchas

- **CustomEvent polyfill** in `src/lib/polyfills.ts`, imported at the top of `src/app/_layout.tsx` before any Clerk import. Hermes lacks `CustomEvent`, and Clerk needs it to initialize. Always keep the import first.
- **Email signup**: use `signUp.create({ emailAddress, password })` before sending the email code. `signUp.password()` does not create the attempt ("No sign up attempt was found").
- **OAuth**: use `useSSO` hook + `WebBrowser.openAuthSessionAsync()`, never `signIn.sso()` (web-only popup API).
- **Finalize navigation**: `router.replace()` directly — never call `decorateUrl` (injects Safari ITP redirect, web-only).
- **Onboarding flag**: stored in `unsafeMetadata` (client-writable via `user.update()`). All guards check `unsafeMetadata.onboardingComplete`, NOT `publicMetadata`.

## Tab bar

Labels hidden (`tabBarShowLabel: false` in `(tabs)/_layout.tsx`). Icons only.

## Empty state UX

Every data-driven widget MUST handle the empty state — never show a blank screen.

- Check `data?.length` before rendering content
- lucide icon (`strokeWidth={1.5}`, `colors.textSecondary`), `title-sm` title, `body-sm` description (`text-neutral-400`), CTA button when applicable
- Charts: handle null/undefined data with fallback message
- Loading: React Query `placeholderData` for instant mock data; `isPending`/`isFetching` handled where UX matters

## Map component organization

```
src/
  components/
    map/
      MapView.tsx          # react-native-maps wrapper, forwardRef exposing flyTo/easeTo, DARK_MAP_STYLE (Android only)
      MapMarker.tsx        # Reusable marker with animated pulse
      AreaOverlay.tsx      # Choropleth Polygon/MultiPolygon overlay with color-coded rating
      RouteLine.tsx        # Route Polyline (OSRM response rendered)
      UserLocationDot.tsx  # Blue dot + accuracy ring via MapMarker + expo-location
      PermissionGate.tsx   # Location permission request + fallback UI
  services/
    map/
      osrmClient.ts        # Axios instance for OSRM (route, geocode, search)
  tasks/
    locationTask.ts        # Background location task (registered at app entry)
  features/
    map/
      screens/
        MapScreen.tsx      # Presentational; orchestrates overlays via useMapViewModel
      components/          # ChallengesLayer, RoutesLayer, RecordsLayer, AreaOverlayLabel,
                           # MapLayersBottomSheet, PostRunBottomSheet, RunControlButtons, RunStatsOverlay
      hooks/
        useMapViewModel.ts # All map screen state + handlers
        useRunTracking.ts  # Start/pause/resume/stop, background → foreground fallback
        useMapLayers.ts    # Active layer set + toggles
        useUserLocation.ts # expo-location hook with permission flow
        useMapRegion.ts    # Viewport state + animation
      run/
        RunSession.ts      # Zustand: live run state
        runHistoryStore.ts # Completed runs, persisted to AsyncStorage
      store/
        locationStore.ts   # Zustand: permission state, last known location
      __tests__/
```

## Area overlays (choropleth) logic

AreaOverlay components render **freeform polygon overlays** (choropleth-style) on the map, NOT fixed administrative districts.

### Rendering rules

- An overlay is rendered at a **location + radius** when that area has collected **≥20 user feedbacks** on route conditions
- The overlay **starts gaining color** at **2–3 feedbacks** with low opacity
- Color becomes **more vivid/fully opaque** as feedback count approaches and exceeds 20
- Each overlay shows the **average rating** for that area (1–5 scale)

### Future: merging / adjacency

- When the app has 1000+ active users and dense feedback coverage, adjacent overlays can **merge** or sit **side by side**
- A green-rated area could directly border a red-rated area — the GeoJSON choropleth layer handles this natively via separate polygon features
- The rendering approach (a separate `AreaOverlay` component per polygon, each rendering its own react-native-maps `Polygon`) already supports this: just add more polygons with their own rating/color
- Polygons are smoothed with `chaikinSmooth` (`src/utils/geo.ts`) before rendering

### District boundary data source

- Real Luanda commune boundaries (ADM3 level) from **geoBoundaries**: `https://www.geoboundaries.org/api/current/gbOpen/AGO/ADM3/`
- Direct GeoJSON: `https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/AGO/ADM3/geoBoundaries-AGO-ADM3_simplified.geojson`
- 558 communes in Angola, ~10 in Luanda city (Ingombota, Samba, Maianga, Kilamba Kiaxi, Rangel, Sambizanga, Cazenga, Viana, Futungo de Belas, Kilamba)
- License: Creative Commons Attribution 3.0
- The same polygons are seeded into the Supabase `areas` table. The hardcoded `LUANDA_DISTRICTS` in the map view model should move to reading from it.

## Project docs

| File                         | Tracked | Purpose                                                     |
| ---------------------------- | ------- | ----------------------------------------------------------- |
| `docs/PRD.md`                | yes     | Product requirements (Portuguese); source of product intent |
| `PLAN.md`                    | yes     | Feature progress log, fixes, to-do                          |
| `docs/PROD_BUILD.md`         | yes     | Expo Go workarounds to undo before a production EAS build   |
| `docs/SCHEMA.md`             | no      | Supabase schema + RLS working doc                           |
| `docs/SUPABASE_MIGRATION.md` | no      | File-by-file map from mocks to Supabase                     |

## Animation style

Prefer subtle `withTiming` transitions (~250ms, small scale + opacity) over bouncy `withSpring`. Springs were rejected for being too bouncy.
