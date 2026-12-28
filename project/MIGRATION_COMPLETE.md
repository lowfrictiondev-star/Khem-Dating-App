# Superseded migration notes

This file previously asserted that the database, Storage policies, matching functions, and app build had all been migrated and verified. Those claims are not supported by the evidence available in this repository and should not be used as a deployment record.

The current state is:

- The repository contains `supabase/migrations/20261227190000_profile_photo_lifecycle.sql`.
- That migration has **not** been applied or verified against the live Supabase project.
- Existing live schema and Storage policies must be inspected in the canonical project; the repository does not provide a complete schema history.
- One earlier Android log showed Storage upload/download verification and a photo metadata insert, but did not prove public URL/image rendering.
- Repository-wide lint/typecheck currently fail; see [VERIFICATION_RESULTS.md](./VERIFICATION_RESULTS.md).

Use [Supabase setup](./SUPABASE_SETUP.md), [photo lifecycle](./photo-upload-fix.md), and [verification results](./VERIFICATION_RESULTS.md) as the current references. Do not treat this file as evidence of a completed migration.
