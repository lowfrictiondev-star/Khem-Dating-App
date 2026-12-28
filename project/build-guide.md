# Native build guide

Run commands from the `project/` directory. The app uses Expo and EAS Build for native iOS/Android artifacts.

## EAS profiles

| Profile | Android | iOS |
| --- | --- | --- |
| `development` | Development client APK | Simulator build |
| `preview` | Internal-distribution APK | Internal device build |
| `production` | Play Store app bundle | Release build |

Build examples:

```powershell
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile development
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform ios --profile production
```

The Android npm shortcuts are also available: `npm run build:android:development`, `npm run build:android:preview`, and `npm run build:android:production`.

`npm run build:ios` runs `expo export --platform ios`; it exports the JS bundle and is **not** a signed native iOS build. Use EAS for an IPA/device build. `npm run build:web` is a web export and does not validate native-only behavior.

## Before building

1. Confirm `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in the selected EAS profile match the intended backend. They are client-visible values; do not use a service-role key.
2. Ensure `app.config.js` and `eas.json` use the intended app identifiers and platform settings.
3. Check Apple signing/App Store Connect setup before iOS distribution; the `submit.production.ios` values in `eas.json` are placeholders and must be replaced for submission.
4. Apply and verify any required backend migrations separately. A successful native build does not verify database schema, Storage policies, or RPCs.
5. Test photo picker, upload, rendering, replacement, deletion, and primary selection on a physical device.

## Validation status

This repository's current lint/typecheck limitations and the photo flow's pending live-backend/device checks are listed in [VERIFICATION_RESULTS.md](./VERIFICATION_RESULTS.md). A successful build has not been run as part of the current documentation/photo-lifecycle work.
