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
  RELIGION_OPTIONS
} from '@/types/DatingPreferences';
import { remoteLogger } from './RemoteLoggingService';
import { profileService } from './ProfileService';

type DatingPreferencesRow = Database['public']['Tables']['dating_preferences']['Row'];
type DatingPreferencesInsert = Database['public']['Tables']['dating_preferences']['Insert'];
type DatingPreferencesUpdate = Database['public']['Tables']['dating_preferences']['Update'];
type ProfilePhotoRow = Database['public']['Tables']['profile_photos']['Row'];

class DatingPreferencesService {
  async getDatingPreferences(profileId: string): Promise<{ preferences: DatingPreferences | null; error: Error | null }> {
    try {
      remoteLogger.info('DatingPreferences: Getting preferences', { profileId });

      const { data, error } = await supabase
        .from('dating_preferences')
        .select('*')
        .eq('profile_id', profileId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No preferences found - return default
          return { preferences: this.getDefaultPreferences(profileId), error: null };
        }
        remoteLogger.error('DatingPreferences: Fetch error', error);
        return { preferences: null, error };
      }

      const preferences = this.mapRowToPreferences(data);
      return { preferences, error: null };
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
      remoteLogger.info('DatingPreferences: Updating preferences', { profileId });

      const { profile: ensuredProfile, error: ensureError } = await profileService.ensureProfile(profileId);
      if (ensureError || !ensuredProfile) {
        remoteLogger.error('DatingPreferences: Cannot update - profile does not exist', {
          profileId,
          error: ensureError?.message,
          platform: Platform.OS
        });
        return {
          preferences: null,
          error: ensureError || new Error('Profile does not exist. Please complete your profile first.')
        };
      }

      remoteLogger.info('DatingPreferences: Profile confirmed, proceeding with update', { profileId });

      const updateData = this.mapPreferencesToRow(preferences);

      const { data, error } = await supabase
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
          platform: Platform.OS
        });
        return { preferences: null, error };
      }

      const updatedPreferences = this.mapRowToPreferences(data);
      remoteLogger.info('DatingPreferences: Preferences updated successfully', { profileId });
      return { preferences: updatedPreferences, error: null };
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
      remoteLogger.info('DatingPreferences: Getting compatible profiles', { currentProfileId, limit });

      // Get current user's preferences
      const { preferences: userPrefs, error: prefsError } = await this.getDatingPreferences(currentProfileId);
      if (prefsError) {
        return { profiles: [], error: prefsError };
      }

      // Get current user's profile for reverse compatibility check
      const { data: currentProfile, error: currentProfileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentProfileId)
        .single();

      if (currentProfileError) {
        return { profiles: [], error: currentProfileError };
      }

      // Build query with compatibility filters
      let query = supabase
        .from('profiles')
        .select(`
          *,
          profile_photos(*),
          dating_preferences(*)
        `)
        .neq('id', currentProfileId);

      // Apply gender preference filter
      if (userPrefs?.lookingForGender && userPrefs.lookingForGender.length > 0) {
        query = query.in('gender', userPrefs.lookingForGender);
      }

      // Apply age filter
      if (userPrefs?.ageMin) {
        query = query.gte('age', userPrefs.ageMin);
      }
      if (userPrefs?.ageMax) {
        query = query.lte('age', userPrefs.ageMax);
      }

      // Exclude users we've already interacted with
      const { data: interactions } = await supabase
        .from('user_interactions')
        .select('to_profile_id')
        .eq('from_profile_id', currentProfileId);

      if (interactions && interactions.length > 0) {
        const interactedUserIds = interactions.map(i => i.to_profile_id);
        query = query.not('id', 'in', `(${interactedUserIds.join(',')})`);
      }

      const { data: profiles, error } = await query.limit(limit * 2); // Get more to filter

      if (error) {
        remoteLogger.error('DatingPreferences: Compatible profiles fetch error', error);
        return { profiles: [], error };
      }

      // Filter for mutual compatibility and calculate scores
      const compatibleProfiles: UserProfile[] = [];

      for (const profile of profiles || []) {
        // Check if the other user would be interested in current user
        const otherUserPrefs = profile.dating_preferences?.[0];
        
        let isMutuallyCompatible = true;

        // Check if other user's gender preferences include current user
        if (otherUserPrefs?.looking_for_gender && otherUserPrefs.looking_for_gender.length > 0) {
          if (!otherUserPrefs.looking_for_gender.includes(currentProfile.gender)) {
            isMutuallyCompatible = false;
          }
        }

        // Check if other user's age preferences include current user
        if (otherUserPrefs?.age_min && currentProfile.age < otherUserPrefs.age_min) {
          isMutuallyCompatible = false;
        }
        if (otherUserPrefs?.age_max && currentProfile.age > otherUserPrefs.age_max) {
          isMutuallyCompatible = false;
        }

        if (isMutuallyCompatible) {
          const profilePhotos: ProfilePhotoRow[] = profile.profile_photos || [];
          const userProfile: UserProfile = {
            id: profile.id,
            name: profile.name || '',
            age: profile.age || 0,
            bio: profile.bio || '',
            location: profile.location || '',
            occupation: profile.occupation || '',
            verified: profile.verified || false,
            interests: profile.interests || [],
            photos: profilePhotos.sort(
              (a, b) =>
                Number(b.is_primary) - Number(a.is_primary) ||
                a.photo_order - b.photo_order ||
                a.id - b.id
            ),
            instagramHandle: profile.instagram_handle || undefined,
            relationshipStatus: profile.relationship_status as any || 'single',
            gender: profile.gender as any || 'man',
            pronouns: profile.pronouns as any || 'he/him',
            heightCm: profile.height_cm || undefined,
            bodyType: profile.body_type as any || undefined,
            hasKids: profile.has_kids as any || undefined,
            smoking: profile.smoking as any || undefined,
            drinking: profile.drinking as any || undefined,
            religion: profile.religion as any || undefined,
            createdAt: profile.created_at || '',
            updatedAt: profile.updated_at || '',
          };

          compatibleProfiles.push(userProfile);
        }
      }

      // Sort by compatibility score
      const scoredProfiles = compatibleProfiles
        .map(profile => ({
          profile,
          score: this.calculateCompatibilityScore(currentProfile, profile, userPrefs),
        }))
        .sort((a, b) => b.score.totalScore - a.score.totalScore)
        .slice(0, limit)
        .map(item => item.profile);

      remoteLogger.info('DatingPreferences: Compatible profiles found', { 
        count: scoredProfiles.length,
        totalChecked: profiles?.length || 0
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
    let totalScore = 0;
    const breakdown = {
      frequency: 0,
      proximity: 0,
      recency: 0,
      preferences: 0,
      interests: 0,
    };

    // Preference scoring (weighted heavily)
    let preferenceScore = 0;

    // Height compatibility (15 points)
    if (userPrefs?.heightMinCm && userPrefs?.heightMaxCm && otherUser.heightCm) {
      if (otherUser.heightCm >= userPrefs.heightMinCm && otherUser.heightCm <= userPrefs.heightMaxCm) {
        preferenceScore += 15;
      } else {
        preferenceScore += 5; // Partial points for being close
      }
    } else {
      preferenceScore += 10; // Default points if no preference set
    }

    // Body type compatibility (15 points)
    if (userPrefs?.bodyTypePref && userPrefs.bodyTypePref.length > 0) {
      if (otherUser.bodyType && userPrefs.bodyTypePref.includes(otherUser.bodyType)) {
        preferenceScore += 15;
      } else {
        preferenceScore += 3;
      }
    } else {
      preferenceScore += 12;
    }

    // Religion compatibility (20 points - high weight)
    if (userPrefs?.religionPref && userPrefs.religionPref.length > 0) {
      if (otherUser.religion && userPrefs.religionPref.includes(otherUser.religion)) {
        preferenceScore += 20;
      } else {
        preferenceScore += 5;
      }
    } else {
      preferenceScore += 15;
    }

    // Kids compatibility (10 points)
    if (userPrefs?.hasKidsPref && userPrefs.hasKidsPref.length > 0) {
      if (otherUser.hasKids && userPrefs.hasKidsPref.includes(otherUser.hasKids)) {
        preferenceScore += 10;
      } else {
        preferenceScore += 3;
      }
    } else {
      preferenceScore += 8;
    }

    // Lifestyle compatibility (smoking + drinking = 20 points)
    if (userPrefs?.smokingPref && userPrefs.smokingPref.length > 0) {
      if (otherUser.smoking && userPrefs.smokingPref.includes(otherUser.smoking)) {
        preferenceScore += 10;
      } else {
        preferenceScore += 5;
      }
    } else {
      preferenceScore += 8;
    }

    if (userPrefs?.drinkingPref && userPrefs.drinkingPref.length > 0) {
      if (otherUser.drinking && userPrefs.drinkingPref.includes(otherUser.drinking)) {
        preferenceScore += 10;
      } else {
        preferenceScore += 5;
      }
    } else {
      preferenceScore += 8;
    }

    breakdown.preferences = Math.min(preferenceScore, 100);

    // Interest compatibility (high weight for shared interests)
    let interestScore = 0;
    if (currentUser.interests && otherUser.interests) {
      const sharedInterests = currentUser.interests.filter((interest: string) =>
        otherUser.interests.includes(interest)
      );
      interestScore = Math.min(sharedInterests.length * 8, 50); // 8 points per shared interest, max 50
    }
    breakdown.interests = interestScore;

    // Calculate total score with weights
    totalScore = (
      breakdown.preferences * 0.45 + // 45% weight on preferences
      breakdown.interests * 0.35 +   // 35% weight on interests
      50 * 0.20                      // 20% base compatibility score
    );

    return {
      userId: otherUser.id,
      totalScore: Math.round(totalScore),
      proximityScore: 0, // Will be added by proximity service
      preferenceScore: breakdown.preferences,
      interestScore: breakdown.interests,
      isCompatible: totalScore >= 40, // Minimum compatibility threshold
      breakdown,
    };
  }

  private getDefaultPreferences(profileId: string): DatingPreferences {
    return {
      id: '',
      profileId,
      lookingForGender: ['woman'], // Default, will be updated based on user's gender
      ageMin: 22,
      ageMax: 35,
      maxDistanceKm: 50,
      relationshipStatusPref: ['single'],
      bodyTypePref: [],
      hasKidsPref: [],
      smokingPref: ['never', 'socially'],
      drinkingPref: ['never', 'socially', 'regularly'],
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
      lookingForGender: row.looking_for_gender as any[] || [],
      ageMin: row.age_min || 18,
      ageMax: row.age_max || 100,
      maxDistanceKm: row.max_distance_km || 50,
      relationshipStatusPref: row.relationship_status_pref as any[] || [],
      heightMinCm: row.height_min_cm || undefined,
      heightMaxCm: row.height_max_cm || undefined,
      bodyTypePref: row.body_type_pref as any[] || [],
      hasKidsPref: row.has_kids_pref as any[] || [],
      smokingPref: row.smoking_pref as any[] || [],
      drinkingPref: row.drinking_pref as any[] || [],
      religionPref: row.religion_pref as any[] || [],
      dealbreakers: row.dealbreakers || [],
      createdAt: row.created_at || '',
      updatedAt: row.updated_at || '',
    };
  }

  private mapPreferencesToRow(preferences: Partial<DatingPreferences>): Partial<DatingPreferencesInsert> {
    return {
      looking_for_gender: preferences.lookingForGender,
      age_min: preferences.ageMin,
      age_max: preferences.ageMax,
      max_distance_km: preferences.maxDistanceKm,
      relationship_status_pref: preferences.relationshipStatusPref,
      height_min_cm: preferences.heightMinCm,
      height_max_cm: preferences.heightMaxCm,
      body_type_pref: preferences.bodyTypePref,
      has_kids_pref: preferences.hasKidsPref,
      smoking_pref: preferences.smokingPref,
      drinking_pref: preferences.drinkingPref,
      religion_pref: preferences.religionPref,
      dealbreakers: preferences.dealbreakers,
    };
  }

  async checkCompatibility(user1Id: string, user2Id: string): Promise<{ compatible: boolean; error: Error | null }> {
    try {
      const { data, error } = await supabase.rpc('check_dating_compatibility', {
        user1_id: user1Id,
        user2_id: user2Id,
      });

      if (error) {
        return { compatible: false, error };
      }

      return { compatible: data || false, error: null };
    } catch (error) {
      return { compatible: false, error: error as Error };
    }
  }

  async getEnhancedProximityScores(
    targetProfileId: string
  ): Promise<{ scores: CompatibilityScore[]; error: Error | null }> {
    try {
      const { data, error } = await supabase.rpc('calculate_enhanced_proximity_score', {
        target_profile_id: targetProfileId,
      });

      if (error) {
        return { scores: [], error };
      }

      const scores: CompatibilityScore[] = (data || []).map((row: any) => ({
        userId: row.other_profile_id,
        totalScore: Math.round(row.overall_score || 0),
        proximityScore: Math.round((row.frequency_score + row.proximity_score + row.recency_score) / 3),
        preferenceScore: Math.round(row.preference_score || 0),
        interestScore: Math.round(row.interest_score || 0),
        isCompatible: row.is_compatible || false,
        breakdown: {
          frequency: Math.round(row.frequency_score || 0),
          proximity: Math.round(row.proximity_score || 0),
          recency: Math.round(row.recency_score || 0),
          preferences: Math.round(row.preference_score || 0),
          interests: Math.round(row.interest_score || 0),
        },
      }));

      return { scores, error: null };
    } catch (error) {
      return { scores: [], error: error as Error };
    }
  }

  // Helper method to format height for display
  formatHeight(heightCm: number): string {
    const feet = Math.floor(heightCm / 30.48);
    const inches = Math.round((heightCm % 30.48) / 2.54);
    return `${heightCm}cm (${feet}'${inches}")`;
  }

  // Helper method to get display labels
  getDisplayLabel(type: string, value: string): string {
    const optionMaps = {
      gender: GENDER_OPTIONS,
      pronouns: PRONOUN_OPTIONS,
      relationshipStatus: RELATIONSHIP_STATUS_OPTIONS,
      bodyType: BODY_TYPE_OPTIONS,
      hasKids: KIDS_STATUS_OPTIONS,
      smoking: SMOKING_OPTIONS,
      drinking: DRINKING_OPTIONS,
      religion: RELIGION_OPTIONS,
    };

    const options = optionMaps[type as keyof typeof optionMaps];
    const option = options?.find(opt => opt.value === value);
    return option?.label || value;
  }
}

export const datingPreferencesService = new DatingPreferencesService();