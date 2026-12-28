# Apple Developer and App Store setup

This guide is a project checklist, not proof that Apple accounts, signing, or App Store Connect are configured.

1. Use the organization-owned Apple Developer account and register the bundle identifier configured by the evaluated Expo app config.
2. Create the corresponding App Store Connect app record and confirm team ownership.
3. Configure EAS iOS credentials through the approved account. Keep signing credentials out of source control and chat logs.
4. Replace the placeholder values under `submit.production.ios` in `eas.json` with the correct App Store Connect metadata.
5. Build the intended profile with EAS and install the artifact on physical iOS hardware.
6. Configure store listing, age rating, privacy disclosures, account deletion/contact information, screenshots, and review notes based only on shipped behavior.

Use the [iOS build status](./ios-build-status.md) and [release checklist](./build-checklist.md) to track remaining work. No Apple account or signing setup has been verified as part of this repository task.
