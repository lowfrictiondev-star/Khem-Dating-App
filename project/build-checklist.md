# Release readiness checklist

Do not mark an item complete until the evidence exists for the intended release artifact and backend.

## App and configuration

- [ ] Confirm the app identifier, display name, icons, splash assets, privacy strings, and version.
- [ ] Verify the selected EAS profile targets the approved Supabase project without exposing client keys in logs.
- [ ] Replace Apple submission placeholders in `eas.json` and confirm signing.
- [ ] Resolve or explicitly accept repository-wide lint/typecheck errors.

## Backend and privacy

- [ ] Compare live schema, grants, RLS policies, and Storage bucket settings against app requirements.
- [ ] Apply and verify the profile-photo lifecycle migration in the intended project.
- [ ] Validate account ownership boundaries for profile photos and test with a second account.
- [ ] Complete legal/privacy review for location, profile, photo, and account-deletion behavior.
- [ ] Verify user reporting, blocking, retention, and deletion flows before claiming them in store copy.

## Photo acceptance

- [ ] Upload a library image and a camera image on Android and iOS.
- [ ] Verify stored object bytes, corresponding metadata row, public/signed URL behavior, and rendered `Image`.
- [ ] Verify one retry and a visible error state on load failure.
- [ ] Verify replace, delete, primary selection, promotion after deleting primary, and persisted ordering.
- [ ] Confirm no Storage object or database row is unintentionally left behind after failure.

## Product and platform testing

- [ ] Confirm mock/demo data is not mistaken for production matching or messaging.
- [ ] Test authentication and profile flows on release builds.
- [ ] Test permissions, accessibility, offline/error states, and supported device sizes.
- [ ] Run platform-specific smoke tests and review crash/error reporting.
- [ ] Validate App Store / Play listing copy and screenshots against actually shipped features.

See [architecture](./docs/ARCHITECTURE.md), [photo lifecycle](./photo-upload-fix.md), and [verification results](./VERIFICATION_RESULTS.md).
