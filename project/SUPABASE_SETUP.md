# Supabase client setup

## App configuration

The Expo app's Supabase client reads:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

`app.config.js` loads local `.env` values. The `EXPO_PUBLIC_*` variables are included in the client bundle; use only the Supabase public/publishable client key. Never put a `service_role` key in app code, `.env` used by the app, `eas.json`, or a client-facing EAS environment.

For local development, create `project/.env` (do not commit it) with:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-public-client-key
```

The EAS `development`, `preview`, and `production` profiles currently define those same public values as the local `.env`. This alignment was checked without printing the values. If the intended Supabase project changes, update `.env` and all build profiles together, then verify again without logging credentials.

## Current backend boundary

The repository does not contain a complete, authoritative schema history for the live database. Treat the Supabase Dashboard/project as the source of truth for existing tables, bucket settings, policies, and deployed functions. Do not rely on older docs claiming that all tables, RLS rules, proximity functions, or Storage policies were verified.

For profile photos, the app expects:

- `profiles` and `profile_photos` tables with the columns used by `ProfileService`;
- the `profile-photos` Storage bucket with access policies appropriate to public URL delivery;
- owner-scoped table/storage permissions;
- the photo lifecycle SQL functions from the checked-in migration.

The migration `supabase/migrations/20261227190000_profile_photo_lifecycle.sql` has not been deployed as part of this work. Review its assumptions against the live schema and RLS before applying it. See [photo lifecycle](./photo-upload-fix.md) and [Storage policy requirements](./STORAGE_POLICIES.md).

## EAS build commands

Use the profile that matches the required artifact:

```powershell
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile development
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform ios --profile production
```

The iOS development profile is configured for a simulator; preview and production are device/release-oriented. Apple signing and App Store Connect placeholders in `eas.json` still need real project-owned values before submission. See [build guide](./build-guide.md).
