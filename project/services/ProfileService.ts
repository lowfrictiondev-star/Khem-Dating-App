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

export interface ProfileWithPhotos extends Profile {
  photos: ProfilePhoto[];
  privacy_settings?: PrivacySettings;
  private_zones?: PrivateZone[];
}

class ProfileService {
  async ensureProfile(userId: string, userEmail?: string): Promise<{ profile: Profile | null; error: Error | null }> {
    if (!supabase) {
      return { profile: null, error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('ProfileService: Ensuring profile exists', {
        userId,
        userEmail,
        platform: Platform.OS
      });

      const { data: existingProfiles, error: fetchError, count } = await supabase
        .from('profiles')
        .select('*', { count: 'exact' })
        .eq('id', userId);

      if (fetchError) {
        remoteLogger.error('ProfileService: Error checking for existing profile', {
          message: fetchError.message,
          code: fetchError.code,
          platform: Platform.OS
        });
        return { profile: null, error: fetchError };
      }

      remoteLogger.info('ProfileService: Profile check result', {
        userId,
        count: count || 0,
        rowsFound: existingProfiles?.length || 0,
        platform: Platform.OS
      });

      if (count && count > 1) {
        remoteLogger.warn('ProfileService: Multiple profiles found! Cleaning up duplicates', {
          userId,
          count,
          platform: Platform.OS
        });

        const sortedProfiles = existingProfiles!.sort((a, b) =>
          new Date(b.updated_at || b.created_at).getTime() -
          new Date(a.updated_at || a.created_at).getTime()
        );

        const keepProfile = sortedProfiles[0];
        const deleteIds = sortedProfiles.slice(1).map(p => p.id);

        remoteLogger.info('ProfileService: Keeping newest profile, deleting others', {
          keepId: keepProfile.id,
          deleteCount: deleteIds.length
        });

        for (const id of deleteIds) {
          await supabase.from('profiles').delete().eq('id', id);
        }

        return { profile: keepProfile, error: null };
      }

      if (count === 0 || !existingProfiles || existingProfiles.length === 0) {
        remoteLogger.info('ProfileService: No profile found, creating one', {
          userId,
          platform: Platform.OS
        });

        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .upsert({
            id: userId,
            name: userEmail ? userEmail.split('@')[0] : 'User',
            location_name: '',
            occupation: '',
            verified: false,
            interests: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'id'
          })
          .select()
          .maybeSingle();

        if (createError) {
          remoteLogger.error('ProfileService: Failed to create profile', {
            message: createError.message,
            code: createError.code,
            platform: Platform.OS
          });
          return { profile: null, error: createError };
        }

        remoteLogger.info('ProfileService: Profile created successfully', {
          userId,
          profileId: newProfile?.id,
          platform: Platform.OS
        });

        return { profile: newProfile, error: null };
      }

      remoteLogger.info('ProfileService: Profile exists', {
        userId,
        profileId: existingProfiles[0].id,
        platform: Platform.OS
      });

      return { profile: existingProfiles[0], error: null };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: ensureProfile catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS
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
          platform: Platform.OS
        });
        return { profile: null, error: profileError };
      }

      if (!profile) {
        remoteLogger.warn('ProfileService: Profile not found, attempting to create', {
          profileId,
          count: count || 0,
          platform: Platform.OS
        });

        const { profile: ensuredProfile, error: ensureError } = await this.ensureProfile(profileId);

        if (ensureError || !ensuredProfile) {
          remoteLogger.error('ProfileService: Failed to ensure profile', {
            message: ensureError?.message,
            platform: Platform.OS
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
          photos: (retryProfile.profile_photos || []).sort((a: ProfilePhoto, b: ProfilePhoto) => a.photo_order - b.photo_order),
          privacy_settings: retryProfile.privacy_settings?.[0] || null,
          private_zones: retryProfile.private_zones || [],
        };

        return { profile: profileWithPhotos, error: null };
      }

      const profileWithPhotos = {
        ...profile,
        photos: (profile.profile_photos || []).sort((a: ProfilePhoto, b: ProfilePhoto) => a.photo_order - b.photo_order),
        privacy_settings: profile.privacy_settings?.[0] || null,
        private_zones: profile.private_zones || [],
      };

      remoteLogger.info('ProfileService: Profile fetched successfully', {
        profileId,
        photosCount: profileWithPhotos.photos.length,
        photoUrls: profileWithPhotos.photos.slice(0, 2).map((p: ProfilePhoto) => p.photo_url),
        platform: Platform.OS
      });

      return {
        profile: profileWithPhotos,
        error: null,
      };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: Get profile catch error', {
        message: err.message,
        platform: Platform.OS
      });
      return { profile: null, error: err };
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
          photos: [] as ProfilePhoto[],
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
        query = query.ilike('location', `%${location}%`);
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
        photos: (profile.profile_photos || []).sort((a: ProfilePhoto, b: ProfilePhoto) => a.photo_order - b.photo_order),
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
    try {
      remoteLogger.info('ProfileService: Starting native-safe photo upload', {
        profileId,
        fileUri,
        mimeType,
        photoOrder,
        platform: Platform.OS
      });

      const { profile: ensuredProfile, error: ensureError } = await this.ensureProfile(profileId);
      if (ensureError || !ensuredProfile) {
        remoteLogger.error('ProfileService: Cannot upload photo - profile does not exist', {
          profileId,
          error: ensureError?.message,
          platform: Platform.OS
        });
        return { photo: null, error: ensureError || new Error('Profile does not exist') };
      }

      remoteLogger.info('ProfileService: Verifying file exists', { fileUri });

      const fileInfo = await FileSystem.getInfoAsync(fileUri);

      remoteLogger.info('ProfileService: FileSystem.getInfoAsync result', {
        exists: fileInfo.exists,
        size: fileInfo.exists && 'size' in fileInfo ? fileInfo.size : 'N/A',
        uri: fileInfo.uri,
        platform: Platform.OS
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
          fileSizeMB: (fileSize / (1024 * 1024)).toFixed(2)
        });
        return { photo: null, error };
      }

      remoteLogger.info('ProfileService: File validation passed', {
        fileSize,
        fileSizeMB: (fileSize / (1024 * 1024)).toFixed(2)
      });

      remoteLogger.info('ProfileService: Reading file as base64');

      const base64String = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      remoteLogger.info('ProfileService: Base64 read complete', {
        base64Length: base64String.length,
        platform: Platform.OS
      });

      const byteCharacters = atob(base64String);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const bytes = new Uint8Array(byteNumbers);

      remoteLogger.info('ProfileService: Decoded to Uint8Array', {
        byteLength: bytes.byteLength,
        platform: Platform.OS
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
          mimeType
        });
        fileExtension = 'jpg';
      }

      remoteLogger.info('ProfileService: Extension determined', {
        fileExtension,
        mimeType,
        allowedExtensions: ALLOWED_EXTENSIONS
      });

      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(7);
      const storagePath = `${profileId}/${timestamp}_${randomId}.${fileExtension}`;

      remoteLogger.info('ProfileService: Uploading to storage', {
        storagePath,
        byteLength: bytes.byteLength,
        contentType: mimeType || `image/${fileExtension}`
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
          platform: Platform.OS
        });
        return { photo: null, error: uploadError };
      }

      remoteLogger.info('ProfileService: Storage upload successful', {
        path: uploadData.path,
        fullPath: uploadData.fullPath,
        id: uploadData.id
      });

      remoteLogger.info('ProfileService: Verifying upload with storage.download()');

      const { data: downloadData, error: downloadError } = await supabase.storage
        .from('profile-photos')
        .download(storagePath);

      if (downloadError || !downloadData || downloadData.size === 0) {
        remoteLogger.error('ProfileService: Verification failed - file not downloadable', {
          downloadError: downloadError?.message,
          downloadSize: downloadData?.size || 0,
          storagePath
        });

        await supabase.storage.from('profile-photos').remove([storagePath]);
        remoteLogger.info('ProfileService: Removed unverifiable file from storage');

        return {
          photo: null,
          error: new Error('Upload verification failed. File is not accessible.')
        };
      }

      remoteLogger.info('ProfileService: Verification successful', {
        downloadSize: downloadData.size,
        storagePath
      });

      const { data: { publicUrl } } = supabase.storage
        .from('profile-photos')
        .getPublicUrl(storagePath);

      remoteLogger.info('ProfileService: Generated clean public URL', {
        storagePath,
        publicUrl,
        platform: Platform.OS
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
          platform: Platform.OS
        });

        try {
          await supabase.storage
            .from('profile-photos')
            .remove([storagePath]);
          remoteLogger.info('ProfileService: Cleaned up uploaded file after DB error');
        } catch (cleanupError) {
          const errorMessage = cleanupError instanceof Error ? cleanupError.message : 'Unknown cleanup error';
          remoteLogger.warn('ProfileService: Failed to cleanup file', {
            message: errorMessage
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
        platform: Platform.OS
      });

      return { photo, error: null };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: Upload catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS
      });
      return { photo: null, error: err };
    }
  }

  async deletePhoto(photoId: string): Promise<{ error: Error | null }> {
    try {
      remoteLogger.info('ProfileService: Deleting photo', { photoId });

      const { data: photo, error: fetchError } = await supabase
        .from('profile_photos')
        .select('id, file_path, photo_url')
        .eq('id', photoId)
        .single();

      if (fetchError) {
        remoteLogger.error('ProfileService: Failed to fetch photo for deletion', fetchError);
        return { error: fetchError };
      }

      if (!photo) {
        remoteLogger.error('ProfileService: Photo not found', { photoId });
        return { error: new Error('Photo not found') };
      }

      remoteLogger.info('ProfileService: Found photo to delete', {
        photoId: photo.id,
        filePath: photo.file_path
      });

      if (photo.file_path) {
        remoteLogger.info('ProfileService: Deleting from storage using file_path', {
          filePath: photo.file_path
        });

        const { error: storageError } = await supabase.storage
          .from('profile-photos')
          .remove([photo.file_path]);

        if (storageError) {
          remoteLogger.warn('ProfileService: Failed to delete from storage', {
            error: storageError.message,
            filePath: photo.file_path
          });
        } else {
          remoteLogger.info('ProfileService: Storage file deleted successfully');
        }
      } else {
        remoteLogger.warn('ProfileService: No file_path found, skipping storage deletion');
      }

      const { error: dbError } = await supabase
        .from('profile_photos')
        .delete()
        .eq('id', photoId);

      if (dbError) {
        remoteLogger.error('ProfileService: Failed to delete photo from database', {
          error: dbError.message,
          photoId
        });
        return { error: dbError };
      }

      remoteLogger.info('ProfileService: Photo deleted successfully from DB', { photoId });

      return { error: null };
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      remoteLogger.error('ProfileService: Delete photo catch error', {
        message: err.message,
        platform: Platform.OS
      });
      return { error: err };
    }
  }

  async reorderPhotos(profileId: string, photoIds: string[]): Promise<{ error: Error | null }> {
    try {
      // Update photo order and primary status
      const updates = photoIds.map((photoId, index) => ({
        id: photoId,
        photo_order: index,
        is_primary: index === 0,
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from('profile_photos')
          .update({
            photo_order: update.photo_order,
            is_primary: update.is_primary,
          })
          .eq('id', update.id)
          .eq('profile_id', profileId);

        if (error) {
          return { error };
        }
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async updatePrivacySettings(
    profileId: string,
    settings: Partial<Omit<PrivacySettings, 'id' | 'profile_id' | 'created_at' | 'updated_at'>>
  ): Promise<{ settings: PrivacySettings | null; error: Error | null }> {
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