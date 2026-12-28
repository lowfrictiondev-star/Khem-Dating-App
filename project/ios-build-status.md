# iOS build status

This file records configuration facts and remaining work; it is not a claim that the app is App Store ready.

## Current configuration

- EAS profiles are defined in `eas.json`.
- The development iOS profile is configured for a simulator.
- Preview and production profiles are configured for device/release builds.
- The production submit section contains placeholder Apple ID, App Store Connect app ID, and team ID values. These must be replaced with project-owned values before submission.
- `npm run build:ios` exports JavaScript for iOS; it does not create a signed IPA. Use `npx eas-cli@latest build --platform ios --profile <development|preview|production>` for native builds.

## Still required

- Confirm bundle identifier and signing configuration in the evaluated Expo config/EAS project.
- Configure Apple Developer and App Store Connect ownership, signing, privacy details, and distribution.
- Run a native build and test install on supported physical iOS devices.
- Verify camera/photo library permissions and the complete profile-photo lifecycle.
- Complete privacy, accessibility, App Store listing, and review-policy checks.

No EAS iOS build, TestFlight upload, or App Store submission is claimed by this document update. See [build guide](./build-guide.md) and [release checklist](./build-checklist.md).
