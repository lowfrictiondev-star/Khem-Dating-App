# Profile photo lifecycle

## What the phone logs establish

The supplied Expo log showed one Android test photo with non-zero local bytes, a successful Storage upload and download of the same byte count, a successful `profile_photos` insert marked primary, and a profile fetch returning that row. This is evidence that upload and metadata persistence succeeded for that test. The logs did not show an unauthenticated public-URL response or a React Native `Image` `onLoad`/`onError` callback, so they did not establish why the thumbnail failed.

## Current implementation

### Upload and database persistence

`PhotoUploadModal` opens the camera or library, optionally crops the image, and passes its URI and MIME type to `ProfileService.uploadPhoto`.

The service:

1. Confirms the profile exists and the local file is present, non-empty, and no larger than 10 MB.
2. Reads and decodes the file into bytes and uploads it to the `profile-photos` bucket under `{profileId}/{timestamp}_{random}.{extension}`.
3. Downloads the object back from Storage and verifies that the response has non-zero size.
4. Inserts a `profile_photos` row with the clean public URL, Storage path, order, and primary flag.
5. Removes the uploaded Storage object if verification or the metadata insert fails.

The download verification uses the authenticated Storage client. It does **not** prove that an unauthenticated public URL is readable or that React Native can render the image.

### Rendering and diagnostics

Profile views sort photo rows by primary flag, order, and ID. `ProfilePhotoImage` appends render-only query parameters to avoid reusing a stale image cache entry, records `Image` load/error callbacks, retries once after a short delay, and then shows the provided error state. The saved `photo_url` remains the clean URL.

On a device, use the `ProfilePhotoImage` log entries to distinguish:

- no photo row returned by the profile query;
- `Image` load failure (inspect the sanitized native error and public bucket policy);
- successful `Image` load with a remaining layout/UI issue.

### Replace, delete, and primary selection

- **Replace:** uploads a new object/row, reorders the new row into the replaced row's position, then removes the old row and object. This is a multi-step operation across database and Storage, not one transaction; the service reports failures and refreshes the available photo list.
- **Delete:** `delete_profile_photo` removes the database row and compacts order/promotes the next photo; the client then removes the Storage object. If Storage cleanup fails, the photo is removed from the profile but the service reports that the object may remain orphaned.
- **Primary:** selecting a photo reorders it to position zero. The database RPC sets exactly the first ordered photo primary.

These mutations depend on `supabase/migrations/20261227190000_profile_photo_lifecycle.sql`. The migration exists in the repository but has **not** been applied or verified against the live Supabase project. Do not expect replace/delete/primary changes to work on a database without those functions.

## Required backend checks

Before testing the new lifecycle against a real account:

1. Confirm the selected EAS profile targets the intended Supabase project.
2. Compare the live `profile_photos` schema with the migration assumptions: UUID `profile_id`, numeric/bigint `id`, and `photo_order` / `is_primary` columns.
3. Review the existing table RLS policies and grants. The migration functions are `SECURITY INVOKER`, so authenticated users need permitted access to their own rows for the updates/deletes performed inside the functions.
4. Review the `profile-photos` bucket and its policies. The app builds public URLs; confirm public read is an intentional privacy choice and owner-scoped writes/deletes match the `{profileId}/...` path.
5. Apply the migration to the intended project using the team's approved Supabase workflow, then verify both RPCs exist. Applying it is a backend operation and has not been done by this change.

See [Supabase setup](./SUPABASE_SETUP.md) and [Storage policies](./STORAGE_POLICIES.md).

## Device acceptance checklist

Run on a signed-in Android and iOS account after the migration and policies are verified:

- Upload a cropped library image and a camera image; confirm a non-zero byte upload, one row, and a rendered thumbnail.
- Force a failed/slow image request and confirm one retry followed by either a successful image or a visible error state.
- Open the stored public URL without an authenticated session in a controlled test; verify the response is an image. Do not paste the URL or keys into issue logs.
- Add several photos; confirm display order and exactly one primary photo.
- Set a non-primary photo as primary; reload the profile and confirm it persists.
- Delete the primary photo; confirm the next photo becomes primary and order is contiguous.
- Replace a photo; confirm the new image appears in the original slot, the old row is removed, and the final count is unchanged.
- Test unauthorized cross-user photo operations and confirm RLS denies them.
- Simulate Storage cleanup failure and confirm the UI reports the partial failure without keeping a deleted photo in the profile list.

No device acceptance run or live database migration application is claimed by this documentation update.
