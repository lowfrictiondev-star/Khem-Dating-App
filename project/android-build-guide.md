# Android EAS development

Android is the primary development and release target. The app uses Expo managed configuration; generate native builds with EAS rather than expecting location or Bluetooth behavior to work in a browser.

## Build commands

Run these commands from the `project` directory (the dating app source, not the separate `khemapp` starter):

```powershell
npm run dev
npm run build:android:development
npm run build:android:preview
npm run build:android:production
```

The development and preview profiles produce installable APKs. The production profile produces an Android App Bundle for Play distribution. Install a development build on a physical Android device for native-module and permission testing.

The Android build scripts explicitly pass `--platform android`; use them instead of running a bare `eas build`, which can prompt for a platform or build more than one.

## Location and privacy

The Android manifest is configured for foreground and background location and the location foreground service. Background access requires a separate runtime grant and is subject to Android battery, force-stop, and Play policy restrictions; the permission does not guarantee uninterrupted tracking. Ask for these permissions only as part of a clear, user-initiated opt-in flow.

Private-zone coordinates are stored with Android secure storage. Encounters inside a configured home, work, school, or custom zone must be excluded from collection, ranking, and disclosure.

## Match score priority

The score gives 80% to same-time encounters: proximity (30%), estimated nearby duration (25%), recency (10%), and repeated co-presence (15%). Shared-venue routines contribute 10%, with compatibility at 10%. The routine signal is intentionally weaker than direct co-presence.

## Bluetooth status

`react-native-ble-plx` is used for central scanning. It does not implement the app's BLE advertising protocol, so this build must not represent scans as verified Khem-user encounters. A supported advertising implementation and an authenticated, rotating encounter-token protocol are required before live BLE matching can be enabled.

## Current demo boundary

Development builds use deterministic sample profiles and encounter scenarios. They are labeled as sample data and do not request location permissions automatically. Production does not use those sample matches. Live encounter ingestion, server-side matching, and persistent background location processing still require implementation and physical-device validation.