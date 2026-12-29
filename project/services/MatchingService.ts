import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';
import { datingPreferencesService } from './DatingPreferencesService';

type UserInteraction = Database['public']['Tables']['user_interactions']['Row'];
type Match = Database['public']['Tables']['matches']['Row'];
type ProximityEncounter = Database['public']['Tables']['proximity_encounters']['Row'];
type ProfilePhoto = Database['public']['Tables']['profile_photos']['Row'];

export interface MatchWithProfile extends Match {
  profile1?: any;
  profile2?: any;
  otherProfile?: any;
}

export interface LikeWithProfile extends UserInteraction {
  from_profile?: any;
}

function sanitizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  return cleaned.length > 0 && !cleaned.includes('@') ? cleaned : null;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  return cleaned.length > 0 && !cleaned.includes('@') ? cleaned : '';
}

function normalizeJoinedProfile(profile: any) {
  if (!profile || typeof profile !== 'object') return null;

  return {
    ...profile,
    username: sanitizeUsername(profile.username),
    name: sanitizeName(profile.name),
    location: typeof profile.location_name === 'string' ? profile.location_name : '',
  };
}

class MatchingService {
  private get client() {
    if (!supabase) {
      throw new Error('Supabase is not configured');
    }

    return supabase;
  }

  private sortProfileIds(idA: string, idB: string): [string, string] {
    return idA.toLowerCase() <= idB.toLowerCase() ? [idA, idB] : [idB, idA];
  }

  async likeProfile(fromProfileId: string, toProfileId: string): Promise<{ match: Match | null; error: Error | null }> {
    try {
      // Create the interaction
      const { error: interactionError } = await this.client
        .from('user_interactions')
        .insert({
          from_profile_id: fromProfileId,
          to_profile_id: toProfileId,
          interaction_type: 'like',
        });

      if (interactionError) {
        return { match: null, error: interactionError };
      }

      // Check if a match was created (the trigger handles this)
      const [profile1Id, profile2Id] = this.sortProfileIds(fromProfileId, toProfileId);
      const { data: match, error: matchError } = await this.client
        .from('matches')
        .select('*')
        .eq('profile1_id', profile1Id)
        .eq('profile2_id', profile2Id)
        .maybeSingle();

      if (matchError) {
        return { match: null, error: matchError };
      }

      return { match: match || null, error: null };
    } catch (error) {
      return { match: null, error: error as Error };
    }
  }

  async superLikeProfile(fromProfileId: string, toProfileId: string): Promise<{ match: Match | null; error: Error | null }> {
    try {
      // Create the interaction
      const { error: interactionError } = await this.client
        .from('user_interactions')
        .insert({
          from_profile_id: fromProfileId,
          to_profile_id: toProfileId,
          interaction_type: 'super_like',
        });

      if (interactionError) {
        return { match: null, error: interactionError };
      }

      // Check if a match was created
      const [profile1Id, profile2Id] = this.sortProfileIds(fromProfileId, toProfileId);
      const { data: match, error: matchError } = await this.client
        .from('matches')
        .select('*')
        .eq('profile1_id', profile1Id)
        .eq('profile2_id', profile2Id)
        .maybeSingle();

      if (matchError) {
        return { match: null, error: matchError };
      }

      return { match: match || null, error: null };
    } catch (error) {
      return { match: null, error: error as Error };
    }
  }

  async passProfile(fromProfileId: string, toProfileId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await this.client
        .from('user_interactions')
        .insert({
          from_profile_id: fromProfileId,
          to_profile_id: toProfileId,
          interaction_type: 'pass',
        });

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async getMatches(profileId: string): Promise<{ matches: MatchWithProfile[]; error: Error | null }> {
    try {
      const { data: matches, error } = await this.client
        .from('matches')
        .select(`
          *,
          profile1:profiles!matches_profile1_id_fkey(
            id,
            username,
            name,
            age,
            bio,
            location_name,
            occupation,
            verified,
            interests,
            profile_photos(*)
          ),
          profile2:profiles!matches_profile2_id_fkey(
            id,
            username,
            name,
            age,
            bio,
            location_name,
            occupation,
            verified,
            interests,
            profile_photos(*)
          )
        `)
        .or(`profile1_id.eq.${profileId},profile2_id.eq.${profileId}`)
        .eq('is_active', true)
        .order('matched_at', { ascending: false });

      if (error) {
        return { matches: [], error };
      }

      // Normalize joined profiles (clean username/name + location_name -> location)
      const matchesWithOtherProfile: MatchWithProfile[] = (matches || []).map((match) => {
        const profile1 = normalizeJoinedProfile(match.profile1);
        const profile2 = normalizeJoinedProfile(match.profile2);
        const otherProfile = match.profile1_id === profileId ? profile2 : profile1;

        return {
          ...match,
          profile1,
          profile2,
          otherProfile,
        };
      });

      return { matches: matchesWithOtherProfile, error: null };
    } catch (error) {
      return { matches: [], error: error as Error };
    }
  }

  async unmatch(matchId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await this.client
        .from('matches')
        .update({ is_active: false })
        .eq('id', matchId);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async recordProximityEncounter(
    profile1Id: string,
    profile2Id: string,
    encounter: Omit<ProximityEncounter, 'id' | 'profile1_id' | 'profile2_id' | 'created_at'>
  ): Promise<{ encounter: ProximityEncounter | null; error: Error | null }> {
    try {
      const { data, error } = await this.client
        .from('proximity_encounters')
        .insert({
          profile1_id: profile1Id,
          profile2_id: profile2Id,
          ...encounter,
        })
        .select()
        .single();

      return { encounter: data, error };
    } catch (error) {
      return { encounter: null, error: error as Error };
    }
  }

  async getProximityMatches(profileId: string): Promise<{ matches: any[]; error: Error | null }> {
    try {
      // Get enhanced proximity scores with dating preferences
      const { scores, error: scoresError } = await datingPreferencesService.getEnhancedProximityScores(profileId);

      if (scoresError) {
        return { matches: [], error: scoresError };
      }

      // Get profiles for users with good proximity scores
      const profileIds = scores
        .filter(score => score.totalScore > 40 && score.isCompatible)
        .map(score => score.userId);

      if (profileIds.length === 0) {
        return { matches: [], error: null };
      }

      const { data: profiles, error: profilesError } = await this.client
        .from('profiles')
        .select(`
          *,
          profile_photos(*)
        `)
        .in('id', profileIds);

      if (profilesError) {
        return { matches: [], error: profilesError };
      }

      // Combine profiles with their proximity scores
      const proximityMatches = (profiles || []).map(profile => {
        const score = scores.find(s => s.userId === profile.id);
        const rawScore = score as Record<string, any> | undefined;
        const photos: ProfilePhoto[] = Array.isArray(profile.profile_photos)
          ? profile.profile_photos
          : [];

        return {
          ...profile,
          username: sanitizeUsername(profile.username),
          name: sanitizeName(profile.name),
          location: profile.location_name || '',
          photos: [...photos]
            .sort(
              (a, b) =>
                Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) ||
                (a.photo_order ?? 0) - (b.photo_order ?? 0) ||
                (a.id ?? 0) - (b.id ?? 0)
            )
            .map(photo => photo.photo_url)
            .filter((url): url is string => Boolean(url)),
          proximityScore: {
            ...score,
            score: score?.totalScore ?? 0,
            totalEncounters:
              typeof rawScore?.totalEncounters === 'number' ? rawScore.totalEncounters : 0,
            totalDuration:
              typeof rawScore?.totalDuration === 'number' ? rawScore.totalDuration : 0,
            averageDistance:
              typeof rawScore?.averageDistance === 'number' ? rawScore.averageDistance : -1,
            lastEncounter: rawScore?.lastEncounter
              ? new Date(rawScore.lastEncounter)
              : new Date(),
          },
          matchReason: this.generateMatchReason(score),
        };
      });

      return { matches: proximityMatches, error: null };
    } catch (error) {
      return { matches: [], error: error as Error };
    }
  }

  private generateMatchReason(score: any): string {
    if (!score) return 'Compatible based on your preferences';

    if (score.preferenceScore > 80) {
      return `High compatibility match (${score.preferenceScore}% preference match)`;
    } else if (score.interestScore >= 15) {
      const sharedCount = Math.max(1, Math.round(score.interestScore / 15));
      return `You share ${sharedCount} ${sharedCount === 1 ? 'interest' : 'interests'} in common`;
    } else if (score.proximityScore > 70) {
      return 'You were in the same area recently';
    } else {
      return 'Compatible based on your preferences';
    }
  }

  async getLikesReceived(profileId: string): Promise<{ likes: LikeWithProfile[]; error: Error | null }> {
    try {
      const { data: likes, error } = await this.client
        .from('user_interactions')
        .select(`
          *,
          from_profile:profiles!user_interactions_from_profile_id_fkey(
            id,
            username,
            name,
            age,
            bio,
            location_name,
            occupation,
            verified,
            interests,
            profile_photos(*)
          )
        `)
        .eq('to_profile_id', profileId)
        .in('interaction_type', ['like', 'super_like'])
        .order('created_at', { ascending: false });

      if (error) {
        return { likes: [], error };
      }

      const likesWithProfiles: LikeWithProfile[] = (likes || []).map((like) => ({
        ...like,
        from_profile: normalizeJoinedProfile(like.from_profile),
      }));

      return { likes: likesWithProfiles, error: null };
    } catch (error) {
      return { likes: [], error: error as Error };
    }
  }

  async getInteractionHistory(profileId: string): Promise<{ interactions: UserInteraction[]; error: Error | null }> {
    try {
      const { data: interactions, error } = await this.client
        .from('user_interactions')
        .select('*')
        .eq('from_profile_id', profileId)
        .order('created_at', { ascending: false });

      return { interactions: interactions || [], error };
    } catch (error) {
      return { interactions: [], error: error as Error };
    }
  }
}

export const matchingService = new MatchingService();
