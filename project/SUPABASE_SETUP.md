# Supabase Setup Guide for Khem Dating App

## Current Status

✅ **Database Schema**: Fully created with all tables for proximity-based dating
✅ **Storage Bucket**: `profile-photos` bucket created with proper policies
✅ **RLS Policies**: All tables have Row Level Security enabled
✅ **Photo Upload Fix**: Enhanced with cache-busting and retry mechanisms

## Database Tables Created

1. **profiles** - User profile information with location data (GPS coordinates)
2. **profile_photos** - User photos stored in Supabase Storage
3. **proximity_encounters** - Records of users being physically near each other (GPS/Bluetooth)
4. **match_scores** - Compatibility scores weighted by proximity
5. **user_interactions** - Swipe actions (like, pass, super_like)
6. **matches** - Mutual matches between users
7. **blocks** - Blocked users
8. **reports** - User reports for moderation
9. **conversations** - Chat conversations between matched users
10. **messages** - Individual messages within conversations
11. **private_zones** - Geofenced areas (home/work) for privacy
12. **dating_preferences** - User preferences (weighted lower than proximity)
13. **notification_settings** - Push notification preferences
14. **privacy_settings** - Privacy controls

## Environment Configuration

The app is configured to read Supabase credentials from environment variables.

### Current Configuration Files:

1. **`.env`** - Contains placeholder values (not tracked in git)
2. **`lib/supabase.ts`** - Reads from `process.env.EXPO_PUBLIC_SUPABASE_URL` and `process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. **`app.json`** - No longer contains hardcoded credentials

### How to Configure:

The Bolt environment automatically provides Supabase credentials. Your app will automatically connect to the Supabase database provisioned for this project.

If you need to manually configure credentials:

1. Get your Supabase project URL and anon key from the Supabase dashboard
2. Update the `.env` file:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
   ```

## Storage Bucket Configuration

The `profile-photos` bucket is configured with:

- **Public Access**: Yes (required for displaying photos in app)
- **File Size Limit**: 10MB
- **Allowed MIME Types**: image/jpeg, image/png, image/webp, image/gif
- **Folder Structure**: `{profile_id}/{timestamp}_{random}.{ext}`

### Storage Policies:

- ✅ Public can view all photos (for matching interface)
- ✅ Users can only upload to their own folder (/{profile_id}/)
- ✅ Users can only update/delete their own photos
- ✅ Organized by profile ID for security

## Photo Upload Bug Fix

The following enhancements were made to fix the placeholder squares issue:

1. **Universal Cache-Busting**: All platforms get cache parameters to prevent stale loads
2. **Enhanced URL Verification**: Uses GET requests with actual blob validation
3. **Progressive Retries**: Up to 5 retry attempts with increasing delays
4. **Fail-Fast Behavior**: Upload fails if image URL isn't accessible
5. **Automatic Retry in UI**: Image components retry failed loads once after 2 seconds
6. **No-Cache Upload**: Storage uploads use `cacheControl: 'no-cache'`

## Proximity Matching Algorithm

The app's unique value proposition is **proximity-based matching**:

### Primary Factors (High Weight):
- **GPS Proximity**: Closer distance = higher score (100 pts for <10m, 0 pts at 1000m)
- **Duration**: Time spent near each other (100 pts for >1 hour total)
- **Frequency**: Number of different days encountered (100 pts for 10+ days)

### Secondary Factors (Lower Weight):
- Interest compatibility
- Physical preferences (height, body type)
- Relationship goals
- Lifestyle preferences (smoking, drinking)

## Database Functions

### Proximity Scoring:
- `calculate_distance_meters(lat1, lon1, lat2, lon2)` - Haversine distance calculation
- `calculate_proximity_score(profile_id_1, profile_id_2)` - Returns proximity, duration, frequency scores

### Privacy:
- `check_private_zone(profile_id, latitude, longitude)` - Checks if coordinates fall within user's geofenced areas

### Automation:
- `check_and_create_match()` - Automatically creates matches on mutual likes
- `update_conversation_last_message()` - Updates conversation timestamps
- `update_updated_at_column()` - Maintains updated_at timestamps

## Security Features

1. **Row Level Security (RLS)**: All tables have RLS enabled
2. **Private Zones**: Users can geofence home/work to prevent location sharing
3. **Storage Policies**: Users can only access their own uploaded files
4. **Blocks & Reports**: Users can block/report inappropriate profiles
5. **Authentication Required**: All operations require authenticated users

## Verification Steps

To verify the setup is working:

1. **Database Connection**: The app automatically connects on launch
2. **User Sign-Up**: Creates profile record in profiles table
3. **Photo Upload**:
   - Uploads file to `profile-photos/{profile_id}/` bucket
   - Verifies URL is accessible before saving to database
   - Returns photo with cache-busting parameters
4. **Photo Display**:
   - Images load with proper cache headers
   - Automatic retry on failed loads
   - Loading states and error states display properly
5. **RLS Testing**: Users can only see their own data and matched profiles

## Next Steps

1. **Test Authentication**: Sign up a new user and verify profile creation
2. **Test Photo Upload**: Upload a profile photo and verify it renders without placeholders
3. **Test Proximity**: Record proximity encounters and verify match score calculation
4. **Test Matching**: Create mutual likes and verify automatic match creation
5. **Test Messaging**: Send messages between matched users
6. **Test Privacy**: Create private zones and verify geofencing works
7. **Test Storage**: Verify photos are stored with correct permissions

## Technical Notes

- All migrations are applied directly to the Supabase database
- No local migration files are tracked (migrations are managed via Supabase)
- The app uses `@supabase/supabase-js` v2 client
- Storage bucket uses public URLs for CDN delivery
- All timestamps use `timestamptz` for timezone support
- Geographic coordinates use `decimal(10,8)` for lat and `decimal(11,8)` for lng
