# Developer guide

This is a short orientation to the current app, not a generic React Native tutorial.

## Run locally

1. Use a supported Node.js version and install dependencies with `npm install`.
2. Create `project/.env` with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Run `npm start` and launch the app on an Android or iOS emulator/device.
4. Run `npm run lint` and `npx tsc --noEmit`; see [verification results](../VERIFICATION_RESULTS.md) for known repository-wide failures.

Do not use a Supabase `service_role` key in the mobile client. Public `EXPO_PUBLIC_*` values are included in the app bundle.

## Follow a feature

- Routes are in `app/` and use Expo Router.
- Shared UI is in `components/`.
- Supabase and domain operations are in `services/`.
- The generated/manual database types are in `types/database.ts`.
- Shared visual tokens are in `theme/`.
- Supabase SQL and Edge Functions live in `supabase/`.

For photo upload behavior, begin with [photo-upload-fix.md](../photo-upload-fix.md) and follow `PhotoUploadModal` → `ProfileService` → Supabase Storage / `profile_photos` → `ProfilePhotoImage`.

## Current product boundaries

Authentication and profile/photo operations use Supabase. Several social screens still use mock/demo data and should not be extended as if a complete production matching, proximity, or messaging backend already exists. See [architecture](./ARCHITECTURE.md) before relying on those flows.

## Builds

Use EAS for native Android/iOS builds. `npm run build:ios` is an Expo export script, not a signed native iOS build. See [build-guide.md](../build-guide.md) for the actual EAS workflow and profile caveats.
