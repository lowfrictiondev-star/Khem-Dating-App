# Android development and builds

The Android app is built with Expo/React Native. Run commands from `project/`.

## Local development

```powershell
npm install
npm run start
```

`npm run start` invokes `expo start --android`. Run against a device or emulator with an appropriate Expo development environment. Native functionality such as image picking and image rendering should be validated on an actual Android device as well.

## EAS artifacts

```powershell
npm run build:android:development
npm run build:android:preview
npm run build:android:production
```

Development and preview profiles produce APKs; production produces an Android App Bundle. The profiles are defined in `eas.json`. The Android profile values for the public Supabase URL/key are explicitly configured there; keep them aligned with the intended backend.

## Feature status and caveats

- The Profile photo flow uses Supabase Storage and `profile_photos`; see [photo lifecycle](./photo-upload-fix.md).
- Discovery and other social UI contains mock/demo boundaries; do not interpret sample profiles or scores as live matches.
- BLE advertising is not implemented as a verified production encounter protocol.
- Android build success alone does not establish correct photo rendering, runtime permissions, background behavior, or live backend policies. Complete the physical-device checks in [build-checklist.md](./build-checklist.md).
