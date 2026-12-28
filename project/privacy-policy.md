# Privacy notice — internal draft only

**This is not a publishable privacy policy and has not received legal review.** It is an engineering checklist of data categories and open questions to resolve before release. Do not provide it to users or submit it to a store as-is.

## Data categories to assess

The current app/backend code and schema indicate that the product may process:

- Account identifiers and authentication data through Supabase Auth.
- Profile details, preferences, and user-provided photos.
- Location and proximity-related data where the relevant flows are enabled.
- Interaction and messaging data where the corresponding backend flows are connected.
- Device permissions and notification-related information.
- Diagnostic/error information used to investigate app behavior.

The exact data collected in a shipped build, retention periods, access, and disclosure must be verified from the current client, Supabase project, Edge Functions, Expo configuration, and any enabled third-party services. Demo/mock screens are not proof that corresponding production backend processing exists.

## Decisions and disclosures required before release

- Identify the legal entity/controller and a monitored privacy contact.
- Document purposes and legal basis for each data category and feature.
- Inventory processors and data transfers, including Supabase, Expo/EAS, Apple, Google, and any logging/analytics provider actually enabled.
- Set retention/deletion rules for accounts, photos/Storage objects, location/proximity data, and messages.
- Verify account deletion and photo deletion end-to-end, including backups and orphan cleanup.
- Explain whether profile photos and location-related information are publicly visible, shared with other users, or used for discovery.
- Document permission choices, background collection behavior, and user controls accurately.
- Complete age, safety, reporting, blocking, and data-subject request requirements with legal counsel.

Do not claim that private-zone, location, deletion, or moderation controls protect data until their behavior has been tested against the live backend and release build.
