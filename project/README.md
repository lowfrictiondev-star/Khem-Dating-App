# Khem Dating App

Khem is a mobile-first dating app built with Expo, React Native, TypeScript, and Supabase. The `project/` directory is the active app; the sibling `khemapp/` directory is a separate starter and is not part of this app's runtime.

## Current status

- Email authentication and profile data use Supabase.
- Profile photos are uploaded to Supabase Storage and represented by rows in `profile_photos`.
- Discover, Matches, and Messages still use mock/demo data in parts of the UI; they are not end-to-end production matching or messaging flows.
- The current visual system is purple with cyan accents, Inter typography, and light surfaces. Some photo controls retain coral accents.
- The database migration for atomic profile-photo primary/reorder/delete operations is present locally but must be applied to the intended Supabase project before those operations can use the RPCs.
- Automated test coverage is not configured. See [docs/README.md](./docs/README.md) for the documentation index and [docs/VERIFICATION_RESULTS.md](./VERIFICATION_RESULTS.md) for current checks.

## Development setup

Requirements: Node.js/npm and an Expo-supported Android or iOS development environment.

1. Install packages with `npm install`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `project/.env`. Use only the public/publishable client key; never put a `service_role` key in the app.
3. Start Expo with `npm start`, then select a device or emulator.
4. Run `npm run lint` and `npx tsc --noEmit` when checking changes. Current repository-wide failures are recorded in [VERIFICATION_RESULTS.md](./VERIFICATION_RESULTS.md).

EAS build profiles are in [eas.json](./eas.json). Their public Supabase settings are intended to match the local `.env`; keep the values aligned when changing backend projects. See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) before configuring a new environment.

## Documentation

- [Current architecture](./docs/ARCHITECTURE.md)
- [Photo upload and lifecycle](./photo-upload-fix.md)
- [Supabase setup](./SUPABASE_SETUP.md)
- [Storage policies](./STORAGE_POLICIES.md)
- [Verification status](./VERIFICATION_RESULTS.md)
- [Documentation index](./docs/README.md)
