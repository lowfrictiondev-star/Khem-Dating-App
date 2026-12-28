# Profile photo Storage and database access

This page describes the access model required by the client. It does not claim that every policy below has been inspected or applied in the live Supabase project. Verify the canonical project's policies in Supabase before changing them; avoid blindly creating duplicate policies.

## Storage contract

- Bucket: `profile-photos`.
- Object path: `{profileId}/{timestamp}_{random}.{extension}`.
- Client upload/delete: authenticated user, restricted to their own profile folder.
- Read: profile screens use Supabase public URLs, so public read must be intentionally enabled for this bucket or the client must be changed to use signed URLs.
- Upload limit enforced in the app: 10 MB. Confirm the bucket's own size and MIME-type limits independently; the app can accept HEIC MIME types, so ensure configured bucket constraints match supported devices.

Because public URLs are used, anyone who obtains a photo URL may be able to view that image. Do not describe the photos as private. If product policy requires private images, switch to signed URL delivery and update discovery rendering before tightening public read.

## Database contract

`profile_photos` must permit the signed-in owner to read and insert their rows. The photo lifecycle migration invokes database operations as the caller (`SECURITY INVOKER`):

- `reorder_profile_photos(p_profile_id uuid, p_photo_ids bigint[])` updates owner photo order and primary state.
- `delete_profile_photo(p_photo_id bigint)` deletes the selected owner row, compacts order, and promotes the first remaining photo.

The caller therefore also needs owner-scoped update/delete rights under the table's grants and RLS policies. Review the existing policy expressions and table schema before applying the migration. The functions check `auth.uid()` against the target profile, but that is not a substitute for reviewing the table's policies.

## Verification steps

1. In Supabase Dashboard, confirm the bucket name, public/private setting, size limit, allowed MIME types, and policies on `storage.objects`.
2. Inspect RLS enabled state, grants, and policies for `profile_photos`; ensure writes cannot target another user's `profile_id`.
3. Confirm the migration functions exist in the same project used by the app and that only the authenticated role can execute them.
4. Test with two accounts: the owner can add, reorder, replace, and delete their own photos; the other account cannot mutate those records or Storage objects.
5. Confirm an unauthenticated request to a public image URL returns an image only if public access is the intended design.

Keep Storage object paths and photo metadata consistent. If database deletion succeeds but Storage cleanup fails, the app now reports that partial failure; remove the orphaned object through an authorized cleanup process.

See [photo lifecycle](./photo-upload-fix.md) for client flow and acceptance checks.
