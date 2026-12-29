import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';
import { Database } from '@/types/database';
import {
  DatingPreferences,
  UserProfile,
  CompatibilityScore,
  GENDER_OPTIONS,
  PRONOUN_OPTIONS,
  RELATIONSHIP_STATUS_OPTIONS,
  BODY_TYPE_OPTIONS,
  KIDS_STATUS_OPTIONS,
  SMOKING_OPTIONS,
  DRINKING_OPTIONS,
  RELIGION_OPTIONS,
} from '@/types/DatingPreferences';
import { remoteLogger } from './RemoteLoggingService';

type DatingPreferencesRow = Database['public']['Tables']['dating_preferences']['Row'];
type DatingPreferencesInsert = Database['public']['Tables']['dating_preferences']['Insert'];
type ProfilePhotoRow = Database['public']['Tables']['profile_photos']['Row'];

export interface EnhancedProximityScore extends CompatibilityScore {
  totalEncounters: number;
  totalDuration: number;
  averageDistance: number;
  lastEncounter: string | null;
}

const MAX_RAW_PREFERENCE_SCORE = 80;
const POINTS_PER_SHARED_INTEREST = 20;
const COMPATIBILITY_THRESHOLD = 40;

class DatingPreferencesService {
  private get client() {
    if (!supabase) {
      throw new Error('Supabase is not configured');
    }

    return supabase;
  }

  async getDatingPreferences(
    profileId: string
  ): Promise<{ preferences: DatingPreferences | null; error: Error | null }> {
    try {
      if (!profileId) {
        return { preferences: null, error: new Error('Profile ID is required') };
      }

      remoteLogger.info('DatingPreferences: Getting preferences', { profileId });

      const { data, error } = await this.client
        .from('dating_preferences')
        .select('*')
        .eq('profile_id', profileId)
        .maybeSingle();

      if (error) {
        remoteLogger.error('DatingPreferences: Fetch error', error);
        return { preferences: null, error };
      }

      if (!data) {
        return { preferences: this.getDefaultPreferences(profileId), error: null };
      }

      return { preferences: this.mapRowToPreferences(data), error: null };
    } catch (error) {
      remoteLogger.error('DatingPreferences: Get preferences catch error', error);
      return { preferences: null, error: error as Error };
    }
  }

  async updateDatingPreferences(
    profileId: string,
    preferences: Partial<DatingPreferences>
  ): Promise<{ preferences: DatingPreferences | null; error: Error | null }> {
    try {
      if (!profileId) {
        return { preferences: null, error: new Error('Profile ID is required') };
      }

      remoteLogger.info('DatingPreferences: Updating preferences', { profileId });

      // Direct existence check avoids a circular import with ProfileService
      const { data: existingProfile, error: profileError } = await this.client
        .from('profiles')
        .select('id')
        .eq('id', profileId)
        .maybeSingle();

      if (profileError || !existingProfile) {
        remoteLogger.error('DatingPreferences: Cannot update - profile does not exist', {
          profileId,
          error: profileError?.message,
          platform: Platform.OS,
        });
        return {
          preferences: null,
          error:
            profileError ||
            new Error('Profile does not exist. Please complete your profile first.'),
        };
      }

      remoteLogger.info('DatingPreferences: Profile confirmed, proceeding with update', {
        profileId,
      });

      const updateData = this.mapPreferencesToRow(preferences);

      const { data, error } = await this.client
        .from('dating_preferences')
        .upsert(
          {
            profile_id: profileId,
            ...updateData,
          },
          {
            onConflict: 'profile_id',
          }
        )
        .select()
        .single();

      if (error) {
        remoteLogger.error('DatingPreferences: Update error', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
          platform: Platform.OS,
        });
        return { preferences: null, error };
      }

      remoteLogger.info('DatingPreferences: Preferences updated successfully', { profileId });
      return { preferences: this.mapRowToPreferences(data), error: null };
    } catch (error) {
      remoteLogger.error('DatingPreferences: Update catch error', error);
      return { preferences: null, error: error as Error };
    }
  }

  async getCompatibleProfiles(
    currentProfileId: string,
    limit: number = 20
  ): Promise<{ profiles: UserProfile[]; error: Error | null }> {
    try {
      remoteLogger.info('DatingPreferences: Getting compatible profiles', {
        currentProfileId,
        limit,
      });

      const { preferences: userPrefs, error: prefsError } =
        await this.getDatingPreferences(currentProfileId);
      if (prefsError) {
        return { profiles: [], error: prefsError };
      }

      const { data: currentProfile, error: currentProfileError } = await this.client
        .from('profiles')
        .select('*')
        .eq('id', currentProfileId)
        .maybeSingle();

      if (currentProfileError || !currentProfile) {
        return {
          profiles: [],
          error: currentProfileError || new Error('Current profile not found'),
        };
      }

      let query = this.client
        .from('profiles')
        .select(
          `
          *,
          profile_photos(*),
          dating_preferences(*)
        `
        )
        .neq('id', currentProfileId);

      // Only apply SQL filters when preferences narrow the pool
      if (userPrefs?.lookingForGender && userPrefs.lookingForGender.length > 0) {
        query = query.in('gender', userPrefs.lookingForGender);
      }

      if (userPrefs?.ageMin != null && userPrefs.ageMin > 18) {
        query = query.gte('age', userPrefs.ageMin);
      }
      if (userPrefs?.ageMax != null && userPrefs.ageMax < 100) {
        query = query.lte('age', userPrefs.ageMax);
      }

      // Exclude users already interacted with
      const { data: interactions, error: interactionsError } = await this.client
        .from('user_interactions')
        .select('to_profile_id')
        .eq('from_profile_id', currentProfileId);

      if (interactionsError) {
        remoteLogger.error('DatingPreferences: Failed to fetch interactions', {
          message: interactionsError.message,
        });
      } else if (interactions && interactions.length > 0) {
        const interactedUserIds = interactions
          .map((i) => i.to_profile_id)
          .filter(Boolean);

        if (interactedUserIds.length > 0) {
          const idList = interactedUserIds.map((id) => `"${id}"`).join(',');
          query = query.not('id', 'in', `(${idList})`);
        }
      }

      const { data: profiles, error } = await query.limit(limit * 2);

      if (error) {
        remoteLogger.error('DatingPreferences: Compatible profiles fetch error', error);
        return { profiles: [], error };
      }

      const compatibleProfiles: UserProfile[] = [];

      for (const profile of profiles || []) {
        // PostgREST returns an object for 1:1 joins and an array for 1:many
        const otherUserPrefs = Array.isArray(profile.dating_preferences)
          ? profile.dating_preferences[0]
          : profile.dating_preferences;

        let isMutuallyCompatible = true;

        if (
          otherUserPrefs?.looking_for_gender &&
          otherUserPrefs.looking_for_gender.length > 0
        ) {
          if (
            !currentProfile.gender ||
            !otherUserPrefs.looking_for_gender.includes(currentProfile.gender)
          ) {
            isMutuallyCompatible = false;
          }
        }

        if (
          currentProfile.age != null &&
          typeof otherUserPrefs?.age_min === 'number' &&
          currentProfile.age < otherUserPrefs.age_min
        ) {
          isMutuallyCompatible = false;
        }
        if (
          currentProfile.age != null &&
          typeof otherUserPrefs?.age_max === 'number' &&
          currentProfile.age > otherUserPrefs.age_max
        ) {
          isMutuallyCompatible = false;
        }

        if (!isMutuallyCompatible) {
          continue;
        }

        const profilePhotos: ProfilePhotoRow[] = Array.isArray(profile.profile_photos)
          ? profile.profile_photos
          : [];

        const sortedPhotos = [...profilePhotos].sort(
          (a, b) =>
            Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) ||
            (a.photo_order ?? 0) - (b.photo_order ?? 0) ||
            (a.id ?? 0) - (b.id ?? 0)
        );

        const cleanUsername =
          typeof profile.username === 'string' && !profile.username.includes('@')
            ? profile.username.trim() || null
            : null;
        const cleanName =
          typeof profile.name === 'string' && !profile.name.includes('@')
            ? profile.name.trim()
            : '';

        const userProfile: UserProfile = {
          id: profile.id,
          username: cleanUsername,
          name: cleanName,
          age: profile.age ?? 0,
          bio: profile.bio || '',
          location: profile.location_name || '',
          occupation: profile.occupation || '',
          verified: profile.verified || false,
          interests: Array.isArray(profile.interests) ? profile.interests : [],
          photos: sortedPhotos,
          instagramHandle: profile.instagram_handle || undefined,
          relationshipStatus: (profile.relationship_status as any) || 'single',
          gender: (profile.gender as any) || 'man',
          pronouns: (profile.pronouns as any) || 'he/him',
          heightCm: profile.height_cm ?? undefined,
          bodyType: (profile.body_type as any) || undefined,
          hasKids: (profile.has_kids as any) || undefined,
          smoking: (profile.smoking as any) || undefined,
          drinking: (profile.drinking as any) || undefined,
          religion: (profile.religion as any) || undefined,
          createdAt: profile.created_at || '',
          updatedAt: profile.updated_at || '',
        };

        compatibleProfiles.push(userProfile);
      }

      const scoredProfiles = compatibleProfiles
        .map((profile) => ({
          profile,
          score: this.calculateCompatibilityScore(currentProfile, profile, userPrefs),
        }))
        .sort((a, b) => b.score.totalScore - a.score.totalScore)
        .slice(0, limit)
        .map((item) => item.profile);

      remoteLogger.info('DatingPreferences: Compatible profiles found', {
        count: scoredProfiles.length,
        totalChecked: profiles?.length || 0,
      });

      return { profiles: scoredProfiles, error: null };
    } catch (error) {
      remoteLogger.error('DatingPreferences: Get compatible profiles catch error', error);
      return { profiles: [], error: error as Error };
    }
  }

  calculateCompatibilityScore(
    currentUser: any,
    otherUser: UserProfile,
    userPrefs?: DatingPreferences | null
  ): CompatibilityScore {
    let rawPreferenceScore = 0;

    // Height compatibility (15 points)
    if (userPrefs?.heightMinCm != null && userPrefs?.heightMaxCm != null && otherUser.heightCm != null) {
      rawPreferenceScore +=
        otherUser.heightCm >= userPrefs.heightMinCm && otherUser.heightCm <= userPrefs.heightMaxCm
          ? 15
          : 5;
    } else {
      rawPreferenceScore += 10;
    }

    // Body type compatibility (15 points)
    if (userPrefs?.bodyTypePref && userPrefs.bodyTypePref.length > 0) {
      rawPreferenceScore +=
        otherUser.bodyType && userPrefs.bodyTypePref.includes(otherUser.bodyType) ? 15 : 3;
    } else {
      rawPreferenceScore += 12;
    }

    // Religion compatibility (20 points)
    if (userPrefs?.religionPref && userPrefs.religionPref.length > 0) {
      rawPreferenceScore +=
        otherUser.religion && userPrefs.religionPref.includes(otherUser.religion) ? 20 : 5;
    } else {
      rawPreferenceScore += 15;
    }

    // Kids compatibility (10 points)
    if (userPrefs?.hasKidsPref && userPrefs.hasKidsPref.length > 0) {
      rawPreferenceScore +=
        otherUser.hasKids && userPrefs.hasKidsPref.includes(otherUser.hasKids) ? 10 : 3;
    } else {
      rawPreferenceScore += 8;
    }

    // Lifestyle compatibility (smoking + drinking = 20 points)
    if (userPrefs?.smokingPref && userPrefs.smokingPref.length > 0) {
      rawPreferenceScore +=
        otherUser.smoking && userPrefs.smokingPref.includes(otherUser.smoking) ? 10 : 5;
    } else {
      rawPreferenceScore += 8;
    }

    if (userPrefs?.drinkingPref && userPrefs.drinkingPref.length > 0) {
      rawPreferenceScore +=
        otherUser.drinking && userPrefs.drinkingPref.includes(otherUser.drinking) ? 10 : 5;
    } else {
      rawPreferenceScore += 8;
    }

    // Normalize both sub-scores onto true 0–100 scales
    const normalizedPreferences = Math.round(
      Math.min(rawPreferenceScore / MAX_RAW_PREFERENCE_SCORE, 1) * 100
    );

    let interestScore = 0;
    if (Array.isArray(currentUser?.interests) && Array.isArray(otherUser.interests)) {
      const currentSet = new Set(
        currentUser.interests
          .filter((i: unknown): i is string => typeof i === 'string')
          .map((i: string) => i.trim().toLowerCase())
      );
      const sharedCount = otherUser.interests.filter(
        (interest) =>
          typeof interest === 'string' && currentSet.has(interest.trim().toLowerCase())
      ).length;
      interestScore = Math.min(sharedCount * POINTS_PER_SHARED_INTEREST, 100);
    }

    const totalScore = Math.round(normalizedPreferences * 0.6 + interestScore * 0.4);

    return {
      userId: otherUser.id,
      totalScore,
      proximityScore: 0,
      preferenceScore: normalizedPreferences,
      interestScore,
      isCompatible: totalScore >= COMPATIBILITY_THRESHOLD,
      breakdown: {
        frequency: 0,
        proximity: 0,
        recency: 0,
        preferences: normalizedPreferences,
        interests: interestScore,
      },
    };
  }

  private getDefaultPreferences(profileId: string): DatingPreferences {
    return {
      id: '',
      profileId,
      lookingForGender: [],
      ageMin: 18,
      ageMax: 100,
      maxDistanceKm: 50,
      relationshipStatusPref: [],
      bodyTypePref: [],
      hasKidsPref: [],
      smokingPref: [],
      drinkingPref: [],
      religionPref: [],
      dealbreakers: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  private mapRowToPreferences(row: DatingPreferencesRow): DatingPreferences {
    return {
      id: row.id,
      profileId: row.profile_id,
      lookingForGender: (row.looking_for_gender as any[]) ?? [],
      ageMin: row.age_min ?? 18,
      ageMax: row.age_max ?? 100,
      maxDistanceKm: row.max_distance_km ?? 50,
      relationshipStatusPref: (row.relationship_status_pref as any[]) ?? [],
      heightMinCm: row.height_min_cm ?? undefined,
      heightMaxCm: row.height_max_cm ?? undefined,
      bodyTypePref: (row.body_type_pref as any[]) ?? [],
      hasKidsPref: (row.has_kids_pref as any[]) ?? [],
      smokingPref: (row.smoking_pref as any[]) ?? [],
      drinkingPref: (row.drinking_pref as any[]) ?? [],
      religionPref: (row.religion_pref as any[]) ?? [],
      dealbreakers: row.dealbreakers ?? [],
      createdAt: row.created_at || '',
      updatedAt: row.updated_at || '',
    };
  }

  private mapPreferencesToRow(
    preferences: Partial<DatingPreferences>
  ): Partial<DatingPreferencesInsert> {
    const row: Partial<DatingPreferencesInsert> = {};

    if (preferences.lookingForGender !== undefined) {
      row.looking_for_gender = preferences.lookingForGender;
    }
    if (preferences.ageMin !== undefined) {
      row.age_min = preferences.ageMin;
    }
    if (preferences.ageMax !== undefined) {
      row.age_max = preferences.ageMax;
    }
    if (preferences.maxDistanceKm !== undefined) {
      row.max_distance_km = preferences.maxDistanceKm;
    }
    if (preferences.relationshipStatusPref !== undefined) {
      row.relationship_status_pref = preferences.relationshipStatusPref;
    }
    if (preferences.heightMinCm !== undefined) {
      row.height_min_cm = preferences.heightMinCm;
    }
    if (preferences.heightMaxCm !== undefined) {
      row.height_max_cm = preferences.heightMaxCm;
    }
    if (preferences.bodyTypePref !== undefined) {
      row.body_type_pref = preferences.bodyTypePref;
    }
    if (preferences.hasKidsPref !== undefined) {
      row.has_kids_pref = preferences.hasKidsPref;
    }
    if (preferences.smokingPref !== undefined) {
      row.smoking_pref = preferences.smokingPref;
    }
    if (preferences.drinkingPref !== undefined) {
      row.drinking_pref = preferences.drinkingPref;
    }
    if (preferences.religionPref !== undefined) {
      row.religion_pref = preferences.religionPref;
    }
    if (preferences.dealbreakers !== undefined) {
      row.dealbreakers = preferences.dealbreakers;
    }

    return row;
  }

  async checkCompatibility(
    user1Id: string,
    user2Id: string
  ): Promise<{ compatible: boolean; error: Error | null }> {
    try {
      const { data, error } = await this.client.rpc('check_dating_compatibility', {
        user1_id: user1Id,
        user2_id: user2Id,
      });

      if (error) {
        remoteLogger.error('DatingPreferences: check_dating_compatibility RPC error', {
          message: error.message,
          code: error.code,
        });
        return { compatible: false, error };
      }

      return { compatible: Boolean(data), error: null };
    } catch (error) {
      remoteLogger.error('DatingPreferences: checkCompatibility catch error', error);
      return { compatible: false, error: error as Error };
    }
  }

  async getEnhancedProximityScores(
    targetProfileId: string
  ): Promise<{ scores: EnhancedProximityScore[]; error: Error | null }> {
    try {
      const { data, error } = await this.client.rpc('calculate_enhanced_proximity_score', {
        p_target_profile_id: targetProfileId,
      });

      if (error) {
        remoteLogger.error('DatingPreferences: calculate_enhanced_proximity_score RPC error', {
          message: error.message,
          code: error.code,
        });
        return { scores: [], error };
      }

      const scores: EnhancedProximityScore[] = (data || []).map((row: any) => {
        const frequency = Math.round(row.frequency_score ?? 0);
        const proximity = Math.round(row.proximity_score ?? 0);
        const recency = Math.round(row.recency_score ?? 0);
        const preferenceScore = Math.round(row.preference_score ?? 0);
        const interestScore = Math.round(row.interest_score ?? 0);

        return {
          userId: row.other_profile_id,
          totalScore: Math.round(row.overall_score ?? 0),
          proximityScore: Math.round((frequency + proximity + recency) / 3),
          preferenceScore,
          interestScore,
          isCompatible: Boolean(row.is_compatible),
          totalEncounters: row.total_encounters != null ? Number(row.total_encounters) : 0,
          totalDuration: row.total_duration != null ? Number(row.total_duration) : 0,
          averageDistance:
            row.average_distance != null && Number.isFinite(Number(row.average_distance))
              ? Number(row.average_distance)
              : -1,
          lastEncounter: row.last_encounter ?? null,
          breakdown: {
            frequency,
            proximity,
            recency,
            preferences: preferenceScore,
            interests: interestScore,
          },
        };
      });

      return { scores, error: null };
    } catch (error) {
      remoteLogger.error('DatingPreferences: getEnhancedProximityScores catch error', error);
      return { scores: [], error: error as Error };
    }
  }

  formatHeight(heightCm: number): string {
    const totalInches = Math.round(heightCm / 2.54);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return `${heightCm}cm (${feet}'${inches}")`;
  }

  getDisplayLabel(type: string, value: string): string {
    const optionMaps: Record<string, readonly { value: string; label: string }[]> = {
      gender: GENDER_OPTIONS,
      pronouns: PRONOUN_OPTIONS,
      relationshipStatus: RELATIONSHIP_STATUS_OPTIONS,
      bodyType: BODY_TYPE_OPTIONS,
      hasKids: KIDS_STATUS_OPTIONS,
      smoking: SMOKING_OPTIONS,
      drinking: DRINKING_OPTIONS,
      religion: RELIGION_OPTIONS,
    };

    const options = optionMaps[type];
    const option = options?.find((opt) => opt.value === value);
    return option?.label || value;
  }
}

export const datingPreferencesService = new DatingPreferencesService();
