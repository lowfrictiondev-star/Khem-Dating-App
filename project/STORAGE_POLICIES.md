# Storage Policies Configuration

This document outlines the Row Level Security (RLS) policies needed for Supabase Storage and the `profile_photos` table.

## Overview

The app uses Supabase Storage to store profile photos. These policies ensure:
- Users can only upload photos to their own folder
- Photos are publicly viewable (for matching and profile viewing)
- Users can delete their own photos
- Database records match storage permissions

## Configuration Steps

### 1. Storage Bucket Setup

The `profile-photos` bucket should already exist. If not, create it via the Supabase Dashboard:

1. Go to **Storage** in the Supabase Dashboard
2. Create a new bucket named `profile-photos`
3. Set it to **Public** (allows public read access)

### 2. Storage RLS Policies

Navigate to **Storage** → **profile-photos** → **Policies** in the Supabase Dashboard and apply these policies:

#### Policy 1: Allow Users to Upload Own Photos

```sql
CREATE POLICY "Users can upload own photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'profile-photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);
```

**Purpose**: Allows authenticated users to upload photos, but only to a folder matching their user ID.

#### Policy 2: Public Photo Access

```sql
CREATE POLICY "Public photo access"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'profile-photos');
```

**Purpose**: Allows anyone (including unauthenticated users) to view photos. This is necessary for the matching and discovery features.

#### Policy 3: Allow Users to Delete Own Photos

```sql
CREATE POLICY "Users can delete own photos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'profile-photos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);
```

**Purpose**: Allows users to delete only their own photos from storage.

### 3. Profile Photos Table RLS

Navigate to **Database** → **profile_photos** → **Policies** and apply these policies:

#### Policy 1: Users Can Manage Own Photos

```sql
CREATE POLICY "Users can manage own photos"
ON profile_photos
FOR ALL
TO authenticated
USING (profile_id = auth.uid())
WITH CHECK (profile_id = auth.uid());
```

**Purpose**: Allows users full access (SELECT, INSERT, UPDATE, DELETE) to their own photo records.

#### Policy 2: Public Can View Photos

```sql
CREATE POLICY "Public can view photos"
ON profile_photos
FOR SELECT
TO public
USING (true);
```

**Purpose**: Allows anyone to view photo records. This is necessary for displaying photos during profile browsing and matching.

### 4. Enable RLS

Ensure RLS is enabled on the `profile_photos` table:

```sql
ALTER TABLE profile_photos ENABLE ROW LEVEL SECURITY;
```

## File Storage Structure

Photos are stored with the following path structure:

```
profile-photos/
├── {user_id_1}/
│   ├── {timestamp}_{random}.jpg
│   └── {timestamp}_{random}.jpg
├── {user_id_2}/
│   └── {timestamp}_{random}.jpg
└── ...
```

Example: `profile-photos/6425f507-5519-47f8-be1a-527454ecdf99/1705345678123_abc123.jpg`

## Security Considerations

1. **User ID Folder Isolation**: Photos are organized by user ID, and policies enforce that users can only write to their own folder.

2. **Public Read Access**: Photos are publicly readable, which is intentional for a dating app where profiles need to be discoverable.

3. **Authenticated Write Access**: Only authenticated users can upload or delete photos, and only for their own profile.

4. **URL Security**: Photo URLs include cache-busting parameters (`?t=timestamp&v=randomId`) to prevent caching issues.

## Troubleshooting

### Upload Fails with "Permission Denied"

**Cause**: Storage policies are not configured correctly.

**Solution**:
1. Check that the `profile-photos` bucket exists and is set to Public
2. Verify the INSERT policy is applied to `storage.objects`
3. Ensure the user is authenticated (`auth.uid()` returns a value)

### Photos Don't Display (Placeholder Squares)

**Cause**: Public read policy is missing or photos aren't publicly accessible.

**Solution**:
1. Verify the SELECT policy on `storage.objects` allows public access
2. Check that the bucket is set to Public
3. Ensure the photo URL is correct and accessible

### Can't Delete Photos

**Cause**: DELETE policy is missing or incorrect.

**Solution**:
1. Verify the DELETE policy on `storage.objects` is applied
2. Check that the policy correctly validates the user owns the folder

## Testing Policies

You can test these policies using the Supabase Dashboard:

1. **Test Upload**: Try uploading a file via the Storage interface
2. **Test Read**: Open the photo URL in an incognito browser window
3. **Test Delete**: Try deleting a photo via the Storage interface

Or test programmatically:

```typescript
// Test upload
const { data, error } = await supabase.storage
  .from('profile-photos')
  .upload(`${userId}/test.jpg`, file);

// Test read (should work even without auth)
const { data: publicUrl } = supabase.storage
  .from('profile-photos')
  .getPublicUrl(`${userId}/test.jpg`);

// Test delete
const { error: deleteError } = await supabase.storage
  .from('profile-photos')
  .remove([`${userId}/test.jpg`]);
```

## Additional Notes

- All storage operations are logged for debugging purposes (see `RemoteLoggingService`)
- Photo uploads include retry logic to handle CDN propagation delays
- The app automatically validates that uploaded photos are accessible before recording them in the database
- If a database insert fails after upload, the storage file is automatically cleaned up

## Related Files

- `services/ProfileService.ts` - Contains photo upload/delete logic
- `components/PhotoManager.tsx` - UI component for managing photos
- `services/RemoteLoggingService.ts` - Logs upload/download operations
