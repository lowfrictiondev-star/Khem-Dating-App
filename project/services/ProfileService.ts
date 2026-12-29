import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';
import { Database } from '@/types/database';
import { UserProfile } from '@/types/DatingPreferences';
import { remoteLogger } from './RemoteLoggingService';
import * as FileSystem from 'expo-file-system';
import { datingPreferencesService } from './DatingPreferencesService';

type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfilePhoto = Database['public']['Tables']['profile_photos']['Row'];
type PrivacySettings = Database['public']['Tables']['privacy_settings']['Row'];
type PrivateZone = Database['public']['Tables']['private_zones']['Row'];

const sortProfilePhotos = (photos: ProfilePhoto[]) =>
  [...photos].sort(
    (a, b) =>
      Number(b.is_primary) - Number(a.is_primary) ||
      a.photo_order - b.photo_order ||
      a.id - b.id
  );

export interface ProfileWithPhotos extends Profile {
  photos: ProfilePhoto[];
  privacy_settings?: PrivacySettings;
  private_zones?: PrivateZone[];
}

class ProfileService {
  async ensureProfile(
    userId: string,
    _userEmail?: string
  ): Promise<{ profile: Profile | null; error: Error | null }> {
    if (!supabase) {
      return { profile: null, error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('ProfileService: Ensuring profile exists', {
        userId,
        platform: Platform.OS,
      });

      const { data: existingProfiles, error: fetchError, count } = await supabase
        .from('profiles')
        .select('*', { count: 'exact' })
        .eq('id', userId);

      if (fetchError) {
        remoteLogger.error('ProfileService: Error checking for existing profile', {
          message: fetchError.message,
          code: fetchError.code,
          platform: Platform.OS,
        });
        return { profile: null, error: fetchError };
      }

      remoteLogger.info('ProfileService: Profile check result', {
        userId,
        count: count || 0,
        rowsFound: existingProfiles?.length || 0,
        platform: Platform.OS,
      });

      if (existingProfiles && existingProfiles.length > 1) {
        remoteLogger.warn('ProfileService: Multiple profiles returned for same id; returning newest without deleting', {
          userId,
          count: existingProfiles.length,
          platform: Platform.OS,
        });

        const sortedProfiles = [...existingProfiles].sort(
          (a, b) =>
            new Date(b.updated_at || b.created_at).getTime() -
            new Date(a.updated_at || a.created_at).getTime()
        );

        return { profile: sortedProfiles[0], error: null };
      }

      if (count === 0 || !existingProfiles || existingProfiles.length === 0) {
        remoteLogger.info('ProfileService: No profile found, creating placeholder row', {
          userId,
          platform: Platform.OS,
        });

        // ignoreDuplicates prevents overwriting a row created concurrently by on_auth_user_created
        const { data: createdProfile, error: createError } = await supabase
          .from('profiles')
          .upsert(
            {
              id: userId,
              name: 'Khem User',
              location_name: '',
              occupation: '',
              verified: false,
              interests: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'id',
              ignoreDuplicates: true,
            }
          )
          .select()
          .maybeSingle();

        if (createError) {
          remoteLogger.error('ProfileService: Failed to create profile', {
            message: createError.message,
            code: createError.code,
            platform: Platform.OS,
          });
          return { profile: null, error: createError };
        }

        let resolvedProfile = createdProfile;

        if (!resolvedProfile) {
          const { data: refetchedProfile, error: refetchError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();

          if (refetchError) {
            return { profile: null, error: refetchError };
          }
          resolvedProfile = refetchedProfile;
        }

        remoteLogger.info('ProfileService: Profile ensured successfully', {
          userId,
          profileId: resolvedProfile?.id,
          platform: Platform.OS,
        });

        return { profile: resolvedProfile, error: null };
      }

      remoteLogger.info('ProfileService: Profile exists', {
        userId,
        profileId: existingProfiles[0].id,
        platform: Platform.OS,
      });

      return { profile: existingProfiles[0], error: null };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: ensureProfile catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS,
      });
      return { profile: null, error: err };
    }
  }

  async getProfile(profileId: string): Promise<{ profile: ProfileWithPhotos | null; error: Error | null }> {
    if (!supabase) {
      return { profile: null, error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('ProfileService: Getting profile', { profileId, platform: Platform.OS });

      const { data: profile, error: profileError, count } = await supabase
        .from('profiles')
        .select(`
          *,
          profile_photos(*),
          privacy_settings(*),
          private_zones(*)
        `, { count: 'exact' })
        .eq('id', profileId)
        .maybeSingle();

      if (profileError) {
        remoteLogger.error('ProfileService: Profile fetch error', {
          message: profileError.message,
          code: profileError.code,
          count: count || 0,
          platform: Platform.OS,
        });
        return { profile: null, error: profileError };
      }

      if (!profile) {
        // Only auto-create a missing row for the currently signed-in user
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser || authUser.id !== profileId) {
          remoteLogger.warn('ProfileService: Profile not found for target user', {
            profileId,
            platform: Platform.OS,
          });
          return { profile: null, error: new Error('Profile not found') };
        }

        remoteLogger.warn('ProfileService: Own profile not found, attempting to create', {
          profileId,
          count: count || 0,
          platform: Platform.OS,
        });

        const { profile: ensuredProfile, error: ensureError } = await this.ensureProfile(profileId);

        if (ensureError || !ensuredProfile) {
          remoteLogger.error('ProfileService: Failed to ensure profile', {
            message: ensureError?.message,
            platform: Platform.OS,
          });
          return { profile: null, error: ensureError || new Error('Failed to create profile') };
        }

        remoteLogger.info('ProfileService: Profile created, retrying fetch');

        const { data: retryProfile, error: retryError } = await supabase
          .from('profiles')
          .select(`
            *,
            profile_photos(*),
            privacy_settings(*),
            private_zones(*)
          `)
          .eq('id', profileId)
          .maybeSingle();

        if (retryError || !retryProfile) {
          return { profile: null, error: retryError || new Error('Profile still not found after creation') };
        }

        const profileWithPhotos = {
          ...retryProfile,
          photos: sortProfilePhotos(retryProfile.profile_photos || []),
          privacy_settings: retryProfile.privacy_settings?.[0] || null,
          private_zones: retryProfile.private_zones || [],
        };

        return { profile: profileWithPhotos, error: null };
      }

      const profileWithPhotos = {
        ...profile,
        photos: sortProfilePhotos(profile.profile_photos || []),
        privacy_settings: profile.privacy_settings?.[0] || null,
        private_zones: profile.private_zones || [],
      };

      remoteLogger.info('ProfileService: Profile fetched successfully', {
        profileId,
        photosCount: profileWithPhotos.photos.length,
        photoUrls: profileWithPhotos.photos.slice(0, 2).map((p: ProfilePhoto) => p.photo_url),
        platform: Platform.OS,
      });

      return {
        profile: profileWithPhotos,
        error: null,
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: Get profile catch error', {
        message: err.message,
        platform: Platform.OS,
      });
      return { profile: null, error: err };
    }
  }

  async getProfilePhotos(profileId: string): Promise<{ photos: ProfilePhoto[]; error: Error | null }> {
    if (!supabase) {
      return { photos: [], error: new Error('Supabase not configured') };
    }

    try {
      const { data, error } = await supabase
        .from('profile_photos')
        .select('*')
        .eq('profile_id', profileId);

      if (error) {
        return { photos: [], error };
      }

      return { photos: sortProfilePhotos(data || []), error: null };
    } catch (error) {
      return {
        photos: [],
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async getDiscoveryProfiles(
    currentUserId: string,
    limit: number = 10,
    ageMin?: number,
    ageMax?: number,
    location?: string
  ): Promise<{ profiles: ProfileWithPhotos[]; error: Error | null }> {
    if (!supabase) {
      return { profiles: [], error: new Error('Supabase not configured') };
    }

    try {
      // Use dating preferences service for better compatibility matching
      const { profiles: compatibleProfiles, error: compatibilityError } =
        await datingPreferencesService.getCompatibleProfiles(currentUserId, limit);

      if (compatibilityError) {
        // Fallback to basic query if preferences service fails
        remoteLogger.warn('ProfileService: Falling back to basic discovery', compatibilityError);
      } else {
        const profilesWithPhotos = compatibleProfiles.map((profile: UserProfile) => ({
          ...profile,
          photos: sortProfilePhotos(profile.photos || []),
          privacy_settings: null,
          private_zones: [] as PrivateZone[],
        })) as unknown as ProfileWithPhotos[];

        return { profiles: profilesWithPhotos, error: null };
      }

      // Original fallback logic
      let query = supabase
        .from('profiles')
        .select(`
          *,
          profile_photos(*)
        `)
        .neq('id', currentUserId)
        .limit(limit);

      // Add age filters if provided
      if (ageMin) {
        query = query.gte('age', ageMin);
      }
      if (ageMax) {
        query = query.lte('age', ageMax);
      }

      // Add location filter if provided
      if (location) {
        query = query.ilike('location_name', `%${location}%`);
      }

      // Exclude users we've already interacted with
      const { data: interactions } = await supabase
        .from('user_interactions')
        .select('to_profile_id')
        .eq('from_profile_id', currentUserId);

      if (interactions && interactions.length > 0) {
        const interactedUserIds = interactions.map(i => i.to_profile_id);
        query = query.not('id', 'in', `(${interactedUserIds.join(',')})`);
      }

      const { data: profiles, error } = await query;

      if (error) {
        return { profiles: [], error };
      }

      const profilesWithPhotos = profiles?.map((profile: Profile & { profile_photos?: ProfilePhoto[] }) => ({
        ...profile,
        photos: sortProfilePhotos(profile.profile_photos || []),
      })) || [];

      return { profiles: profilesWithPhotos, error: null };
    } catch (error) {
      return { profiles: [], error: error as Error };
    }
  }

  async uploadPhoto(
    profileId: string,
    fileUri: string,
    mimeType: string,
    photoOrder: number = 0
  ): Promise<{ photo: ProfilePhoto | null; error: Error | null }> {
    if (!supabase) {
      return { photo: null, error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('ProfileService: Starting native-safe photo upload', {
        profileId,
        fileUri,
        mimeType,
        photoOrder,
        platform: Platform.OS,
      });

      const { profile: ensuredProfile, error: ensureError } = await this.ensureProfile(profileId);
      if (ensureError || !ensuredProfile) {
        remoteLogger.error('ProfileService: Cannot upload photo - profile does not exist', {
          profileId,
          error: ensureError?.message,
          platform: Platform.OS,
        });
        return { photo: null, error: ensureError || new Error('Profile does not exist') };
      }

      remoteLogger.info('ProfileService: Verifying file exists', { fileUri });

      const fileInfo = await FileSystem.getInfoAsync(fileUri);

      remoteLogger.info('ProfileService: FileSystem.getInfoAsync result', {
        exists: fileInfo.exists,
        size: fileInfo.exists && 'size' in fileInfo ? fileInfo.size : 'N/A',
        uri: fileInfo.uri,
        platform: Platform.OS,
      });

      if (!fileInfo.exists) {
        const error = new Error('File does not exist at provided URI');
        remoteLogger.error('ProfileService: File not found', { fileUri });
        return { photo: null, error };
      }

      const fileSize = 'size' in fileInfo ? fileInfo.size : 0;

      if (fileSize === 0) {
        const error = new Error('File is empty or corrupted');
        remoteLogger.error('ProfileService: Empty file', { fileUri, fileSize });
        return { photo: null, error };
      }

      if (fileSize > 10 * 1024 * 1024) {
        const error = new Error('File too large. Maximum size is 10MB.');
        remoteLogger.error('ProfileService: File too large', {
          fileSize,
          fileSizeMB: (fileSize / (1024 * 1024)).toFixed(2),
        });
        return { photo: null, error };
      }

      remoteLogger.info('ProfileService: File validation passed', {
        fileSize,
        fileSizeMB: (fileSize / (1024 * 1024)).toFixed(2),
      });

      remoteLogger.info('ProfileService: Reading file as base64');

      const base64String = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      remoteLogger.info('ProfileService: Base64 read complete', {
        base64Length: base64String.length,
        platform: Platform.OS,
      });

      const byteCharacters = atob(base64String);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const bytes = new Uint8Array(byteNumbers);

      remoteLogger.info('ProfileService: Decoded to Uint8Array', {
        byteLength: bytes.byteLength,
        platform: Platform.OS,
      });

      if (bytes.byteLength === 0) {
        const error = new Error('File conversion resulted in zero bytes');
        remoteLogger.error('ProfileService: Zero bytes after conversion');
        return { photo: null, error };
      }

      const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'];

      let fileExtension = 'jpg';
      if (mimeType) {
        const mimeMap: { [key: string]: string } = {
          'image/jpeg': 'jpg',
          'image/jpg': 'jpg',
          'image/png': 'png',
          'image/gif': 'gif',
          'image/webp': 'webp',
          'image/heic': 'heic',
          'image/heif': 'heic',
        };
        fileExtension = mimeMap[mimeType.toLowerCase()] || 'jpg';
      } else {
        const uriExtension = fileUri.split('.').pop()?.toLowerCase();
        if (uriExtension && ALLOWED_EXTENSIONS.includes(uriExtension)) {
          fileExtension = uriExtension;
        }
      }

      if (!ALLOWED_EXTENSIONS.includes(fileExtension)) {
        remoteLogger.warn('ProfileService: Invalid extension, defaulting to jpg', {
          originalExtension: fileExtension,
          mimeType,
        });
        fileExtension = 'jpg';
      }

      remoteLogger.info('ProfileService: Extension determined', {
        fileExtension,
        mimeType,
        allowedExtensions: ALLOWED_EXTENSIONS,
      });

      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(7);
      const storagePath = `${profileId}/${timestamp}_${randomId}.${fileExtension}`;

      remoteLogger.info('ProfileService: Uploading to storage', {
        storagePath,
        byteLength: bytes.byteLength,
        contentType: mimeType || `image/${fileExtension}`,
      });

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('profile-photos')
        .upload(storagePath, bytes, {
          contentType: mimeType || `image/${fileExtension}`,
          upsert: false,
        });

      if (uploadError) {
        remoteLogger.error('ProfileService: Storage upload failed', {
          message: uploadError.message,
          storagePath,
          platform: Platform.OS,
        });
        return { photo: null, error: uploadError };
      }

      remoteLogger.info('ProfileService: Storage upload successful', {
        path: uploadData.path,
        fullPath: uploadData.fullPath,
        id: uploadData.id,
      });

      remoteLogger.info('ProfileService: Verifying upload with storage.download()');

      const { data: downloadData, error: downloadError } = await supabase.storage
        .from('profile-photos')
        .download(storagePath);

      if (downloadError || !downloadData || downloadData.size === 0) {
        remoteLogger.error('ProfileService: Verification failed - file not downloadable', {
          downloadError: downloadError?.message,
          downloadSize: downloadData?.size || 0,
          storagePath,
        });

        await supabase.storage.from('profile-photos').remove([storagePath]);
        remoteLogger.info('ProfileService: Removed unverifiable file from storage');

        return {
          photo: null,
          error: new Error('Upload verification failed. File is not accessible.'),
        };
      }

      remoteLogger.info('ProfileService: Verification successful', {
        downloadSize: downloadData.size,
        storagePath,
      });

      const { data: { publicUrl } } = supabase.storage
        .from('profile-photos')
        .getPublicUrl(storagePath);

      remoteLogger.info('ProfileService: Generated clean public URL', {
        storagePath,
        publicUrl,
        platform: Platform.OS,
      });

      const { data: photo, error: dbError } = await supabase
        .from('profile_photos')
        .insert({
          profile_id: profileId,
          photo_url: publicUrl,
          file_path: storagePath,
          photo_order: photoOrder,
          is_primary: photoOrder === 0,
        })
        .select()
        .single();

      if (dbError) {
        remoteLogger.error('ProfileService: Database insert failed', {
          message: dbError.message,
          code: dbError.code,
          platform: Platform.OS,
        });

        try {
          await supabase.storage
            .from('profile-photos')
            .remove([storagePath]);
          remoteLogger.info('ProfileService: Cleaned up uploaded file after DB error');
        } catch (cleanupError) {
          const errorMessage = cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error';
          remoteLogger.warn('ProfileService: Failed to cleanup file', {
            message: errorMessage,
          });
        }

        return { photo: null, error: dbError };
      }

      remoteLogger.info('ProfileService: Photo upload completed successfully', {
        photoId: photo.id,
        photoUrl: photo.photo_url,
        filePath: photo.file_path,
        photoOrder: photo.photo_order,
        isPrimary: photo.is_primary,
        platform: Platform.OS,
      });

      return { photo, error: null };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: Upload catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS,
      });
      return { photo: null, error: err };
    }
  }

  async deletePhoto(photoId: string): Promise<{ photos: ProfilePhoto[] | null; error: Error | null }> {
    if (!supabase) {
      return { photos: null, error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('ProfileService: Deleting photo', { photoId });

      const numericPhotoId = Number(photoId);
      if (!Number.isSafeInteger(numericPhotoId) || numericPhotoId <= 0) {
        return { photos: null, error: new Error('Invalid photo ID') };
      }

      const { data: photo, error: fetchError } = await supabase
        .from('profile_photos')
        .select('id, profile_id, file_path')
        .eq('id', numericPhotoId)
        .single();

      if (fetchError) {
        remoteLogger.error('ProfileService: Failed to fetch photo for deletion', fetchError);
        return { photos: null, error: fetchError };
      }

      if (!photo) {
        remoteLogger.error('ProfileService: Photo not found', { photoId });
        return { photos: null, error: new Error('Photo not found') };
      }

      if (!photo.file_path) {
        return { photos: null, error: new Error('Photo storage path is missing') };
      }

      remoteLogger.info('ProfileService: Found photo to delete', {
        photoId: photo.id,
        filePath: photo.file_path,
      });

      const { error: dbError } = await supabase.rpc('delete_profile_photo', {
        p_photo_id: numericPhotoId,
      });

      if (dbError) {
        remoteLogger.error('ProfileService: Failed to delete photo from database', {
          error: dbError.message,
          photoId,
        });
        return { photos: null, error: dbError };
      }

      remoteLogger.info('ProfileService: Photo record deleted successfully', { photoId });

      const { error: storageError } = await supabase.storage
        .from('profile-photos')
        .remove([photo.file_path]);
      const result = await this.getProfilePhotos(photo.profile_id);

      if (storageError || result.error) {
        const details = [
          storageError?.message,
          result.error ? `Could not refresh photos: ${result.error.message}` : null,
        ].filter(Boolean).join('; ');
        remoteLogger.error('ProfileService: Post-delete cleanup or refresh failed', {
          error: details,
          photoId: photo.id,
          filePath: photo.file_path,
        });
        return {
          photos: result.error ? null : result.photos,
          error: new Error(storageError
            ? `Photo removed from your profile, but its stored file could not be deleted: ${details}`
            : `Photo deleted, but the updated photo list could not be loaded: ${details}`),
        };
      }

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: Delete photo catch error', {
        message: err.message,
        platform: Platform.OS,
      });
      return { photos: null, error: err };
    }
  }

  async replacePhoto(
    profileId: string,
    photoId: number,
    fileUri: string,
    mimeType: string
  ): Promise<{ photos: ProfilePhoto[] | null; error: Error | null }> {
    const { photos: currentPhotos, error: fetchError } = await this.getProfilePhotos(profileId);
    if (fetchError) {
      return { photos: null, error: fetchError };
    }

    const replacedIndex = currentPhotos.findIndex(photo => photo.id === photoId);
    if (replacedIndex < 0) {
      return { photos: null, error: new Error('Photo not found') };
    }

    const { photo: newPhoto, error: uploadError } = await this.uploadPhoto(
      profileId,
      fileUri,
      mimeType,
      currentPhotos.length
    );
    if (uploadError || !newPhoto) {
      return { photos: null, error: uploadError || new Error('Replacement photo upload failed') };
    }

    const desiredOrder = [...currentPhotos];
    const [replacedPhoto] = desiredOrder.splice(replacedIndex, 1);
    desiredOrder.splice(replacedIndex, 0, newPhoto);
    desiredOrder.push(replacedPhoto);

    const { error: reorderError } = await this.reorderPhotos(
      profileId,
      desiredOrder.map(photo => String(photo.id))
    );
    if (reorderError) {
      const cleanupResult = await this.deletePhoto(String(newPhoto.id));
      const refreshed = await this.getProfilePhotos(profileId);
      const error = cleanupResult.error
        ? new Error(`${reorderError.message}; replacement cleanup failed: ${cleanupResult.error.message}`)
        : reorderError;
      return { photos: refreshed.photos, error: refreshed.error || error };
    }

    const { photos, error: deleteError } = await this.deletePhoto(String(replacedPhoto.id));
    if (deleteError) {
      const refreshed = await this.getProfilePhotos(profileId);
      return { photos: refreshed.photos, error: refreshed.error || deleteError };
    }

    return { photos, error: null };
  }

  async reorderPhotos(
    profileId: string,
    photoIds: string[]
  ): Promise<{ photos: ProfilePhoto[] | null; error: Error | null }> {
    if (!supabase) {
      return { photos: null, error: new Error('Supabase not configured') };
    }

    try {
      const numericPhotoIds = photoIds.map(Number);
      if (
        numericPhotoIds.some(id => !Number.isSafeInteger(id) || id <= 0) ||
        new Set(numericPhotoIds).size !== numericPhotoIds.length
      ) {
        return { photos: null, error: new Error('Invalid photo ordering') };
      }

      const { error } = await supabase.rpc('reorder_profile_photos', {
        p_profile_id: profileId,
        p_photo_ids: numericPhotoIds,
      });

      if (error) {
        return { photos: null, error };
      }

      return this.getProfilePhotos(profileId);
    } catch (error) {
      return {
        photos: null,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }

  async updatePrivacySettings(
    profileId: string,
    settings: Partial<Omit<PrivacySettings, 'id' | 'profile_id' | 'created_at' | 'updated_at'>>
  ): Promise<{ settings: PrivacySettings | null; error: Error | null }> {
    if (!supabase) {
      return { settings: null, error: new Error('Supabase not configured') };
    }

    try {
      const { data, error } = await supabase
        .from('privacy_settings')
        .update(settings)
        .eq('profile_id', profileId)
        .select()
        .single();

      return { settings: data, error };
    } catch (error) {
      return { settings: null, error: error as Error };
    }
  }

  async addPrivateZone(
    profileId: string,
    zone: Omit<PrivateZone, 'id' | 'profile_id' | 'created_at'>
  ): Promise<{ zone: PrivateZone | null; error: Error | null }> {
    if (!supabase) {
      return { zone: null, error: new Error('Supabase not configured') };
    }

    try {
      const { data, error } = await supabase
        .from('private_zones')
        .insert({
          profile_id: profileId,
          ...zone,
        })
        .select()
        .single();

      return { zone: data, error };
    } catch (error) {
      return { zone: null, error: error as Error };
    }
  }

  async removePrivateZone(zoneId: string): Promise<{ error: Error | null }> {
    if (!supabase) {
      return { error: new Error('Supabase not configured') };
    }

    try {
      const { error } = await supabase
        .from('private_zones')
        .delete()
        .eq('id', zoneId);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async reportProfile(reportedProfileId: string, reason: string): Promise<{ error: Error | null }> {
    try {
      // In a real app, you'd have a reports table
      // For now, we'll just log it
      console.log('Profile reported:', { reportedProfileId, reason });
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async blockProfile(blockedProfileId: string): Promise<{ error: Error | null }> {
    try {
      // In a real app, you'd have a blocks table
      // For now, we'll just log it
      console.log('Profile blocked:', blockedProfileId);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }
}

export const profileService = new ProfileService();
