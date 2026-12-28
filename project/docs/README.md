# Project documentation

This documentation describes the current implementation rather than proposed or planned product capabilities. The app source is in the parent `project/` directory; the sibling `khemapp/` folder is a separate starter project.

## Current state

- Expo SDK 53 / React Native 0.79 / TypeScript app with Expo Router.
- Supabase is used for authentication, profile data, and profile-photo storage.
- Discover, Matches, and Messages still have demo/mock boundaries; see [architecture](./ARCHITECTURE.md).
- Profile photo mutation RPCs require the migration to be applied to the intended Supabase project.
- No automated unit or integration test runner is configured. Current lint and typecheck results are in [verification results](../VERIFICATION_RESULTS.md).

## Guides

| Document | What it covers |
| --- | --- |
| [Architecture](./ARCHITECTURE.md) | Runtime, source layout, service boundaries, design, demo features, and build/test status |
| [Photo lifecycle](../photo-upload-fix.md) | Upload, display, replace, delete, primary selection, and device acceptance checks |
| [Supabase setup](../SUPABASE_SETUP.md) | Local and EAS client configuration |
| [Storage policies](../STORAGE_POLICIES.md) | Photo bucket requirements, access controls, and lifecycle migration |
| [Verification results](../VERIFICATION_RESULTS.md) | Checks actually run and outstanding validation |
| [Build guide](../build-guide.md) | EAS development, preview, and production build workflow |
| [Color tokens](./COLOR_SCHEMES.md) | Current implemented palette, not unimplemented theme proposals |

## Contribution checklist

1. Keep `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` aligned between local `.env` and the selected EAS profile.
2. Never place service-role credentials in client code or `EXPO_PUBLIC_*` variables.
3. Keep app-specific changes inside `project/`; do not assume the separate `khemapp/` starter shares app state.
4. Run the relevant lint/type checks and record failures accurately; do not describe an unrun device check as passed.
5. Update these docs when actual routes, backend contracts, build settings, or test coverage changes.
