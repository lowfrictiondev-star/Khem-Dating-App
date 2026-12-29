import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Alert,
  GestureResponderEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Heart,
  X,
  Star,
  MapPin,
  Briefcase,
  Shield,
  MessageCircle,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { matchingService } from '@/services/MatchingService';
import { mapProfileRowToUser } from '@/services/MessagingService';
import { User, getPublicDisplayName, getFullName } from '@/types/User';
import { colors } from '@/theme/colors';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const HERO_HEIGHT = Math.min(screenHeight * 0.56, 480);

type InteractionAction = 'like' | 'super_like' | 'pass';

export default function ProfileDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ profileId: string | string[] }>();
  const profileId = Array.isArray(params.profileId)
    ? params.profileId[0]
    : params.profileId;

  const [profile, setProfile] = useState<User | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [interactionStatus, setInteractionStatus] = useState<string | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [heroWidth, setHeroWidth] = useState(screenWidth);
  const [loading, setLoading] = useState(true);
  const [submittingAction, setSubmittingAction] =
    useState<InteractionAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isOwnProfile = Boolean(user?.id && profileId && user.id === profileId);

  const loadProfile = useCallback(async () => {
    if (!profileId) {
      setErrorMessage('Profile not found.');
      setLoading(false);
      return;
    }

    if (!supabase) {
      setErrorMessage('Supabase is not configured.');
      setLoading(false);
      return;
    }

    try {
      setErrorMessage(null);

      const profilePromise = supabase
        .from('profiles')
        .select(
          `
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
        `
        )
        .eq('id', profileId)
        .maybeSingle();

      const shouldLoadRelations = Boolean(user?.id && user.id !== profileId);

      const [profileResult, matchesResult, interactionsResult] =
        await Promise.all([
          profilePromise,
          shouldLoadRelations
            ? matchingService.getMatches(user!.id)
            : Promise.resolve({ matches: [], error: null }),
          shouldLoadRelations
            ? matchingService.getInteractionHistory(user!.id)
            : Promise.resolve({ interactions: [], error: null }),
        ]);

      if (!mountedRef.current) return;

      if (profileResult.error) {
        console.error('Failed to load profile:', profileResult.error.message);
        setErrorMessage('Could not load this profile right now.');
        return;
      }

      if (!profileResult.data) {
        setErrorMessage('This profile is no longer available.');
        return;
      }

      setProfile(mapProfileRowToUser(profileResult.data as Record<string, any>));
      setCurrentPhotoIndex(0);

      if (matchesResult.error) {
        console.error('Failed to check match status:', matchesResult.error.message);
      } else {
        const matchedRow = matchesResult.matches.find(
          row => row.otherProfile?.id === profileId
        );
        setMatchId(matchedRow?.id ?? null);
      }

      if (interactionsResult.error) {
        console.error(
          'Failed to check interaction history:',
          interactionsResult.error.message
        );
      } else {
        // Results are newest-first, so the first match is the latest action
        const latest = interactionsResult.interactions.find(
          row => row.to_profile_id === profileId
        );
        setInteractionStatus(latest?.interaction_type ?? null);
      }
    } catch (err) {
      console.error('Failed to load profile detail:', err);
      if (mountedRef.current) {
        setErrorMessage('Could not load this profile right now.');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [profileId, user?.id]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/matches' as any);
    }
  };

  const handleOpenChat = (targetMatchId: string) => {
    router.push({
      pathname: '/chat/[matchId]',
      params: { matchId: targetMatchId },
    } as any);
  };

  const handleInteraction = async (action: InteractionAction) => {
    if (!user?.id || !profileId || isOwnProfile || submittingRef.current) return;

    const targetName = profile ? getPublicDisplayName(profile) : 'this user';
    submittingRef.current = true;
    setSubmittingAction(action);

    try {
      const result =
        action === 'like'
          ? await matchingService.likeProfile(user.id, profileId)
          : action === 'super_like'
            ? await matchingService.superLikeProfile(user.id, profileId)
            : {
                ...(await matchingService.passProfile(user.id, profileId)),
                match: null,
              };

      if (result.error) {
        const pgCode = (result.error as { code?: string }).code;
        if (pgCode === '23505') {
          await loadProfile();
          Alert.alert(
            'Already responded',
            `You already interacted with ${targetName}.`
          );
          return;
        }
        console.error(`Failed to ${action} profile:`, result.error.message);
        Alert.alert('Action failed', result.error.message || 'Please try again.');
        return;
      }

      setInteractionStatus(action);

      if (action === 'pass') {
        handleBack();
        return;
      }

      if (result.match) {
        const newMatchId = result.match.id;
        setMatchId(newMatchId);
        Alert.alert(
          "It's a Match!",
          `You and ${targetName} liked each other.`,
          [
            { text: 'Keep browsing', style: 'cancel' },
            ...(newMatchId
              ? [
                  {
                    text: 'Send Message',
                    onPress: () => handleOpenChat(newMatchId),
                  },
                ]
              : []),
          ]
        );
      } else {
        Alert.alert(
          action === 'super_like' ? 'Super Like sent!' : 'Like sent!',
          `If ${targetName} likes you back, you'll match right away.`
        );
      }
    } catch (err) {
      console.error(`Failed to ${action} profile:`, err);
      Alert.alert('Action failed', 'Please try again.');
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmittingAction(null);
      }
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={colors.gradient.hero} style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <TouchableOpacity
          style={[styles.floatingBack, { top: insets.top + 12 }]}
          onPress={handleBack}>
          <ArrowLeft size={22} color="white" />
        </TouchableOpacity>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="white" />
        </View>
      </LinearGradient>
    );
  }

  if (errorMessage || !profile) {
    return (
      <LinearGradient colors={colors.gradient.hero} style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <TouchableOpacity
          style={[styles.floatingBack, { top: insets.top + 12 }]}
          onPress={handleBack}>
          <ArrowLeft size={22} color="white" />
        </TouchableOpacity>
        <View style={styles.centered}>
          <Text style={styles.errorText}>
            {errorMessage || 'Profile not found.'}
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadProfile}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  const photos = Array.isArray(profile.photos)
    ? profile.photos.filter(
        (url): url is string => typeof url === 'string' && url.length > 0
      )
    : [];
  const safePhotoIndex = Math.min(
    currentPhotoIndex,
    Math.max(0, photos.length - 1)
  );
  const currentPhotoUri = photos[safePhotoIndex];
  const publicName = getPublicDisplayName(profile);
  const fullName = getFullName(profile);
  const showFullNameSubtitle =
    fullName !== null && fullName.toLowerCase() !== publicName.toLowerCase();
  const initial = publicName.charAt(0).toUpperCase();

  const displayName =
    typeof profile.age === 'number' && profile.age > 0
      ? `${publicName}, ${profile.age}`
      : publicName;

  const location =
    typeof profile.location === 'string' ? profile.location.trim() : '';
  const occupation =
    typeof profile.occupation === 'string' ? profile.occupation.trim() : '';
  const bio = typeof profile.bio === 'string' ? profile.bio.trim() : '';
  const interests = Array.isArray(profile.interests)
    ? profile.interests.filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0
      )
    : [];

  const handleHeroPress = (event: GestureResponderEvent) => {
    if (photos.length <= 1) return;
    if (event.nativeEvent.locationX < heroWidth * 0.35) {
      setCurrentPhotoIndex(prev => Math.max(0, prev - 1));
    } else {
      setCurrentPhotoIndex(prev => Math.min(photos.length - 1, prev + 1));
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingBottom: isOwnProfile ? insets.bottom + 24 : 24,
        }}
        showsVerticalScrollIndicator={false}>
        {/* Hero photo gallery */}
        <TouchableOpacity
          style={styles.heroContainer}
          activeOpacity={1}
          onLayout={event => setHeroWidth(event.nativeEvent.layout.width)}
          onPress={handleHeroPress}>
          {currentPhotoUri ? (
            <Image source={{ uri: currentPhotoUri }} style={styles.heroImage} />
          ) : (
            <View style={[styles.heroImage, styles.heroPlaceholder]}>
              <Text style={styles.heroInitial}>{initial}</Text>
            </View>
          )}

          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.45)']}
            style={StyleSheet.absoluteFill}
          />

          {photos.length > 1 && (
            <View style={[styles.indicators, { top: insets.top + 8 }]}>
              {photos.map((uri, index) => (
                <View
                  key={`${uri}-${index}`}
                  style={[
                    styles.indicator,
                    index === safePhotoIndex
                      ? styles.activeIndicator
                      : styles.inactiveIndicator,
                  ]}
                />
              ))}
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.floatingBack,
              { top: insets.top + (photos.length > 1 ? 22 : 12) },
            ]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={handleBack}>
            <ArrowLeft size={22} color="white" />
          </TouchableOpacity>

          {profile.verified && (
            <View
              style={[
                styles.verifiedBadge,
                { top: insets.top + (photos.length > 1 ? 22 : 12) },
              ]}>
              <Shield size={16} color="white" />
            </View>
          )}
        </TouchableOpacity>

        {/* Details sheet */}
        <View style={styles.detailsSheet}>
          <View style={styles.nameRow}>
            <View style={styles.nameBlock}>
              <Text style={styles.name}>{displayName}</Text>
              {showFullNameSubtitle && (
                <Text style={styles.fullNameSubtitle}>{fullName}</Text>
              )}
            </View>
            {matchId && (
              <View style={styles.matchPill}>
                <Heart size={12} color={colors.accent} fill={colors.accent} />
                <Text style={styles.matchPillText}>Matched</Text>
              </View>
            )}
          </View>

          {location.length > 0 && (
            <View style={styles.metaRow}>
              <MapPin size={16} color={colors.accent} />
              <Text style={styles.metaText}>{location}</Text>
            </View>
          )}

          {occupation.length > 0 && (
            <View style={styles.metaRow}>
              <Briefcase size={16} color={colors.accent} />
              <Text style={styles.metaText}>{occupation}</Text>
            </View>
          )}

          {bio.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.bioText}>{bio}</Text>
            </View>
          )}

          {interests.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Interests</Text>
              <View style={styles.interestsGrid}>
                {interests.map((interest, index) => (
                  <View key={`${interest}-${index}`} style={styles.interestChip}>
                    <Text style={styles.interestText}>{interest}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {bio.length === 0 &&
            interests.length === 0 &&
            location.length === 0 &&
            occupation.length === 0 && (
              <Text style={styles.emptyBioText}>
                {publicName} hasn't added profile details yet.
              </Text>
            )}
        </View>
      </ScrollView>

      {/* Sticky action footer */}
      {!isOwnProfile && (
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}>
          {matchId ? (
            <TouchableOpacity
              style={styles.messageButton}
              onPress={() => handleOpenChat(matchId)}>
              <MessageCircle size={18} color="white" />
              <Text style={styles.messageButtonText}>
                Message {publicName}
              </Text>
            </TouchableOpacity>
          ) : interactionStatus === 'like' ||
            interactionStatus === 'super_like' ? (
            <View style={styles.statusBar}>
              <Heart size={16} color={colors.accent} />
              <Text style={styles.statusText}>
                You{' '}
                {interactionStatus === 'super_like' ? 'super-liked' : 'liked'}{' '}
                {publicName} — waiting for them to like you back.
              </Text>
            </View>
          ) : interactionStatus === 'pass' ? (
            <View style={styles.statusBar}>
              <Text style={styles.statusText}>
                You passed on {publicName}.
              </Text>
            </View>
          ) : (
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionButton, styles.passButton]}
                disabled={submittingAction !== null}
                onPress={() => handleInteraction('pass')}>
                {submittingAction === 'pass' ? (
                  <ActivityIndicator size="small" color="#555" />
                ) : (
                  <>
                    <X size={18} color="#555" />
                    <Text style={styles.passText}>Pass</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.superLikeButton]}
                disabled={submittingAction !== null}
                onPress={() => handleInteraction('super_like')}>
                {submittingAction === 'super_like' ? (
                  <ActivityIndicator size="small" color="#1976d2" />
                ) : (
                  <>
                    <Star size={18} color="#1976d2" />
                    <Text style={styles.superLikeText}>Super Like</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.likeButton]}
                disabled={submittingAction !== null}
                onPress={() => handleInteraction('like')}>
                {submittingAction === 'like' ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <Heart size={18} color="white" fill="white" />
                    <Text style={styles.likeText}>Like</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  scroll: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  errorText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  heroContainer: {
    width: '100%',
    height: HERO_HEIGHT,
    position: 'relative',
    backgroundColor: '#2d2d3a',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2d2d3a',
  },
  heroInitial: {
    fontSize: 96,
    fontFamily: 'Inter-Bold',
    color: 'rgba(255,255,255,0.6)',
  },
  indicators: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    gap: 4,
  },
  indicator: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  activeIndicator: {
    backgroundColor: 'white',
  },
  inactiveIndicator: {
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  floatingBack: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  verifiedBadge: {
    position: 'absolute',
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsSheet: {
    flex: 1,
    marginTop: -24,
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  nameBlock: {
    flexShrink: 1,
  },
  name: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: '#222',
  },
  fullNameSubtitle: {
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginTop: 2,
  },
  matchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f6f6f9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    marginTop: 4,
  },
  matchPillText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: colors.accent,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  metaText: {
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: '#444',
    flexShrink: 1,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#222',
    marginBottom: 8,
  },
  bioText: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#444',
    lineHeight: 22,
  },
  emptyBioText: {
    marginTop: 16,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#777',
    fontStyle: 'italic',
  },
  interestsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestChip: {
    backgroundColor: '#f4f4f8',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#e6e6ee',
  },
  interestText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#333',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderRadius: 14,
    minHeight: 48,
  },
  passButton: {
    backgroundColor: '#f2f2f5',
  },
  passText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#555',
  },
  superLikeButton: {
    backgroundColor: '#e8f2fd',
  },
  superLikeText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#1976d2',
  },
  likeButton: {
    backgroundColor: colors.accent,
  },
  likeText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 14,
  },
  messageButtonText: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f6f6f9',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#444',
    textAlign: 'center',
    flexShrink: 1,
  },
});
