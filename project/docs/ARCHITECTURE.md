# Current app architecture

## Scope and runtime

`project/` is the active Khem app. The sibling `khemapp/` directory is a separate starter and is not imported by this app. Khem targets iOS and Android through Expo and React Native. Expo also has web configured, but web is not the validated primary product target.

The app uses Expo SDK 53, React Native 0.79, React 19, TypeScript, Expo Router, and Supabase JS. Routes are file-based under `app/`.

## Main code areas

| Area | Responsibility |
| --- | --- |
| `app/(auth)/` | Sign-in, sign-up, and onboarding routes |
| `app/(tabs)/` | Discover, Matches, Messages, Notifications, Profile, and utility screens |
| `components/` | Shared UI, profile-photo management, forms, and modals |
| `hooks/` | Authentication and proximity-related app hooks |
| `services/` | Supabase access and app-domain services, including profiles, photos, preferences, matching, auth, and messaging |
| `lib/supabase.ts` | Supabase client configuration |
| `types/` | Database and app-domain TypeScript models |
| `supabase/migrations/` | SQL migrations maintained in the repository |
| `supabase/functions/` | Supabase Edge Functions; these use the Deno runtime, not the React Native runtime |
| `theme/` | Shared color and typography tokens |
| `data/mockUsers.ts` | Demo profile data used by the current discovery experience |

## Data and service boundaries

Authentication and profile editing are connected to Supabase. Profile photos are stored as image objects in the `profile-photos` Storage bucket, with metadata and ordering in `profile_photos`. `ProfileService` owns photo upload, URL retrieval, replacement, deletion, and primary selection. `ProfilePhotoImage` centralizes image rendering, load/error diagnostics, and one retry.

Photo mutation flows that call `reorder_profile_photos` or `delete_profile_photo` require the local migration `supabase/migrations/20261227190000_profile_photo_lifecycle.sql` to be applied to the same Supabase project used by the build. The migration has not been applied or verified against the live database as part of this work.

The current UI is not fully wired to production social features:

- Discover uses local demo profiles in its development experience; the user-facing discovery flow is not yet a complete production matching pipeline.
- Matches and Messages include mock/demo content and should not be represented as production-ready end-to-end features.
- Proximity scoring is partly demo-oriented. BLE advertising and a production proximity-matching backend are not established by the current implementation.
- A `MessagingService` exists, but its presence does not mean every messaging screen is connected to it.

## Navigation and design

Expo Router groups authentication routes separately from the main tab experience. The primary UI uses a light surface with a purple palette and cyan accents, with Inter typography. Photo-management controls also contain coral/red accents; they do not represent a separate global theme.

Color-token references should be treated as implementation documentation, not a catalog of selectable themes. The app does not currently expose the previously proposed theme choices as a user setting.

## Environment and builds

`app.config.js` loads local values from `.env`; the Supabase client reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The EAS profiles in `eas.json` define those public variables explicitly and have been checked against the local `.env` for this repository. Do not copy secret server credentials into either location: `EXPO_PUBLIC_*` values are shipped to the client.

If the backend project changes, update the local `.env` and all relevant EAS build profile values together, then verify the project URL/identifier without exposing keys in logs or source control. See [Supabase setup](../SUPABASE_SETUP.md).

## Build, lint, and tests

The package scripts provide Expo development and EAS build commands. `npm run lint` uses Expo's ESLint integration; `npx tsc --noEmit` performs a TypeScript check. There is no configured automated unit/integration test runner at this time.

The current checks are not clean: repository-wide lint reports 5 JSX-escaping errors and warnings in existing screens, and TypeScript reports errors across unrelated app services, Expo notification types, and the Deno Edge Function. The status and limitations are tracked in [VERIFICATION_RESULTS.md](../VERIFICATION_RESULTS.md). A passing lint run on changed photo-related files does not establish an end-to-end device or live-backend pass.
