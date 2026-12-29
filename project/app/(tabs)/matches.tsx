import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { MatchCard } from '@/components/MatchCard';
import { Match, getPublicDisplayName } from '@/types/User';
import { useAuth } from '@/hooks/useAuth';
import { useProximityMatching, ProximityMatch } from '@/hooks/useProximityMatching';
import { matchingService } from '@/services/MatchingService';
import {
  messagingService,
  MatchMessageSummary,
  mapProfileRowToUser,
} from '@/services/MessagingService';
import {
  Heart,
  Users,
  Bluetooth,
  MapPin,
  Star,
  X,
  MessageCircle,
  User as UserIcon,
} from 'lucide-react-native';
import { colors } from '@/theme/colors';

type InteractionAction = 'like' | 'super_like' | 'pass';

function getFirstPhotoUri(photos: unknown): string | undefined {
  if (!Array.isArray(photos)) return undefined;
  return photos.find(
    (url): url is string => typeof url === 'string' && url.length > 0
  );
}

export default function MatchesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { proximityMatches, updateProximityMatches } = useProximityMatching();

  const [matches, setMatches] = useState<Match[]>([]);
  const [messageSummaries, setMessageSummaries] = useState<
    Record<string, MatchMessageSummary>
  >({});
  const [interactionsByProfile, setInteractionsByProfile] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<InteractionAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);

  const requestIdRef = useRef(0);
  const submittingRef = useRef(false);

  const loadMatches = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!user?.id) {
      if (requestId === requestIdRef.current) {
        setMatches([]);
        setMessageSummaries({});
        setInteractionsByProfile({});
        setErrorMessage(null);
        setLoading(false);
      }
      return;
    }

    try {
      setErrorMessage(null);
      const [{ matches: rawMatches, error }, interactionsResult] = await Promise.all([
        matchingService.getMatches(user.id),
        matchingService.getInteractionHistory(user.id),
        updateProximityMatches(),
      ]);

      if (requestId !== requestIdRef.current) return;

      if (interactionsResult.error) {
        console.error('Failed to load interaction history:', interactionsResult.error.message);
      } else {
        const nextMap: Record<string, string> = {};
        // Results are ordered newest-first, so keep the first entry per profile
        for (const interaction of interactionsResult.interactions) {
          if (
            interaction.to_profile_id &&
            interaction.interaction_type &&
            !(interaction.to_profile_id in nextMap)
          ) {
            nextMap[interaction.to_profile_id] = interaction.interaction_type;
          }
        }
        setInteractionsByProfile(nextMap);
      }

      if (error) {
        console.error('Failed to load matches:', error.message);
        setErrorMessage('Could not load matches right now.');
        setMatches([]);
        setMessageSummaries({});
        return;
      }

      const mapped: Match[] = rawMatches
        .filter(row => Boolean(row.otherProfile))
        .map(row => ({
          id: row.id,
          user: mapProfileRowToUser(row.otherProfile),
          matchedAt: row.matched_at ? new Date(row.matched_at) : new Date(),
        }));

      setMatches(mapped);

      if (mapped.length === 0) {
        setMessageSummaries({});
        return;
      }

      const summaryResult = await messagingService.getMessageSummariesForMatches(
        mapped.map(m => m.id),
        user.id
      );

      if (requestId !== requestIdRef.current) return;

      if (summaryResult.error) {
        console.error('Failed to load message previews:', summaryResult.error.message);
      } else {
        setMessageSummaries(summaryResult.summaries);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('Failed to load matches:', err);
      setErrorMessage('Could not load matches right now.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [user?.id, updateProximityMatches]);

  useFocusEffect(
    useCallback(() => {
      void loadMatches();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadMatches])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadMatches();
    setRefreshing(false);
  }, [loadMatches]);

  const handleProximityPress = (pm: ProximityMatch) => {
    setSelectedMatch({
      id: `proximity-${pm.id}`,
      user: pm,
      matchedAt: pm.proximityScore.lastEncounter,
    });
  };

  const handleOpenChat = (matchId: string) => {
    setSelectedMatch(null);
    router.push({
      pathname: '/chat/[matchId]',
      params: { matchId },
    } as any);
  };

  const handleOpenProfile = (profileId: string) => {
    setSelectedMatch(null);
    router.push({
      pathname: '/profile/[profileId]',
      params: { profileId },
    } as any);
  };

  const handleInteraction = async (
    targetProfileId: string,
    targetName: string,
    action: InteractionAction
  ) => {
    if (!user?.id || submittingRef.current) return;

    submittingRef.current = true;
    setSubmittingAction(action);
    try {
      const result =
        action === 'like'
          ? await matchingService.likeProfile(user.id, targetProfileId)
          : action === 'super_like'
            ? await matchingService.superLikeProfile(user.id, targetProfileId)
            : { ...(await matchingService.passProfile(user.id, targetProfileId)), match: null };

      if (result.error) {
        const pgCode = (result.error as { code?: string }).code;
        if (pgCode === '23505') {
          await loadMatches();
          Alert.alert('Already responded', `You already interacted with ${targetName}.`);
          return;
        }
        console.error(`Failed to ${action} profile:`, result.error.message);
        Alert.alert('Action failed', result.error.message || 'Please try again.');
        return;
      }

      setInteractionsByProfile(prev => ({
        ...prev,
        [targetProfileId]: action,
      }));

      if (action === 'pass') {
        setSelectedMatch(null);
        return;
      }

      if (result.match) {
        const newMatchId = result.match.id;
        await loadMatches();
        setSelectedMatch(null);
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
      setSubmittingAction(null);
    }
  };

  const selectedProximityMatch = selectedMatch
    ? proximityMatches.find(match => match.id === selectedMatch.user.id)
    : undefined;

  const matchedEntry = selectedMatch
    ? matches.find(
        match =>
          match.id === selectedMatch.id || match.user.id === selectedMatch.user.id
      )
    : undefined;

  const selectedInteraction = selectedProximityMatch
    ? interactionsByProfile[selectedProximityMatch.id]
    : undefined;

  const selectedDisplayName = selectedMatch
    ? getPublicDisplayName(selectedMatch.user)
    : '';
  const selectedProximityDisplayName = selectedProximityMatch
    ? getPublicDisplayName(selectedProximityMatch)
    : '';
  const matchedEntryDisplayName = matchedEntry
    ? getPublicDisplayName(matchedEntry.user)
    : '';

  // Order message rows by most recent message timestamp (falling back to matchedAt)
  const messageSortedMatches = [...matches].sort((a, b) => {
    const timeA = new Date(
      messageSummaries[a.id]?.lastMessage?.created_at || a.matchedAt
    ).getTime();
    const timeB = new Date(
      messageSummaries[b.id]?.lastMessage?.created_at || b.matchedAt
    ).getTime();
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });

  const hasAnyItems = matches.length > 0 || proximityMatches.length > 0;

  return (
    <LinearGradient colors={colors.gradient.hero} style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Matches</Text>
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Heart size={16} color="white" />
              <Text style={styles.statText}>
                {matches.length} {matches.length === 1 ? 'match' : 'matches'}
              </Text>
            </View>
            {proximityMatches.length > 0 && (
              <View style={[styles.statItem, styles.nearbyStatItem]}>
                <Bluetooth size={14} color="white" />
                <Text style={styles.statText}>
                  {proximityMatches.length} nearby
                </Text>
              </View>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
            />
          }>
          {loading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : (
            <>
              {errorMessage && (
                <Text style={styles.errorText}>{errorMessage}</Text>
              )}

              {/* Live Proximity Encounters Section */}
              {proximityMatches.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Nearby Crossed Paths</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.matchesRow}>
                    {proximityMatches.map(pm => {
                      const avatarUri = getFirstPhotoUri(pm.photos);
                      const pmDisplayName = getPublicDisplayName(pm);
                      const initial = pmDisplayName.charAt(0).toUpperCase();
                      return (
                        <TouchableOpacity
                          key={pm.id}
                          style={styles.nearbyCard}
                          onPress={() => handleProximityPress(pm)}>
                          {avatarUri ? (
                            <Image
                              source={{ uri: avatarUri }}
                              style={styles.nearbyAvatar}
                            />
                          ) : (
                            <View style={[styles.nearbyAvatar, styles.avatarPlaceholder]}>
                              <Text style={styles.avatarInitial}>{initial}</Text>
                            </View>
                          )}
                          <Text style={styles.nearbyName} numberOfLines={1}>
                            {pmDisplayName}
                          </Text>
                          <View style={styles.nearbyMethodRow}>
                            {pm.encounterMethod === 'bluetooth' ? (
                              <Bluetooth size={12} color={colors.accent} />
                            ) : (
                              <MapPin size={12} color={colors.accent} />
                            )}
                            <Text style={styles.nearbyMeta}>
                              {formatRelativeTime(pm.proximityScore.lastEncounter)}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Mutual Matches Section */}
              {matches.length > 0 && (
                <>
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>New Matches</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.matchesRow}>
                      {matches.map(match => (
                        <MatchCard
                          key={match.id}
                          match={match}
                          onPress={() => handleOpenProfile(match.user.id)}
                        />
                      ))}
                    </ScrollView>
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Messages</Text>
                    <View style={styles.messagesContainer}>
                      {messageSortedMatches.map(match => {
                        const avatarUri = getFirstPhotoUri(match.user.photos);
                        const matchDisplayName = getPublicDisplayName(match.user);
                        const initial = matchDisplayName.charAt(0).toUpperCase();
                        const summary = messageSummaries[match.id];
                        const lastMessage = summary?.lastMessage;
                        const hasUnread = (summary?.unreadCount ?? 0) > 0;
                        const previewText = lastMessage
                          ? `${lastMessage.sender_id === user?.id ? 'You: ' : ''}${lastMessage.content}`
                          : 'Say hello to your new match!';
                        const displayDate = lastMessage?.created_at || match.matchedAt;

                        return (
                          <TouchableOpacity
                            key={match.id}
                            style={styles.messageRow}
                            onPress={() => handleOpenChat(match.id)}>
                            {avatarUri ? (
                              <Image source={{ uri: avatarUri }} style={styles.avatar} />
                            ) : (
                              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                                <Text style={styles.avatarInitial}>{initial}</Text>
                              </View>
                            )}
                            <View style={styles.messageContent}>
                              <Text style={styles.messageName} numberOfLines={1}>
                                {matchDisplayName}
                              </Text>
                              <Text
                                style={[
                                  styles.messagePreview,
                                  hasUnread && styles.unreadPreview,
                                ]}
                                numberOfLines={1}>
                                {previewText}
                              </Text>
                            </View>
                            <View style={styles.messageTime}>
                              <Text style={styles.timeText}>
                                {formatRelativeTime(displayDate)}
                              </Text>
                              {hasUnread && <View style={styles.unreadDot} />}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </>
              )}

              {!hasAnyItems && !errorMessage && (
                <View style={styles.emptyState}>
                  <Users size={64} color="#bbb" />
                  <Text style={styles.emptyTitle}>No matches yet</Text>
                  <Text style={styles.emptySubtext}>
                    Keep exploring nearby to cross paths and match!
                  </Text>
                </View>
              )}

              {matches.length === 0 && proximityMatches.length > 0 && (
                <View style={styles.hintBox}>
                  <Text style={styles.hintText}>
                    Tap someone in Nearby Crossed Paths to view details and send a like.
                  </Text>
                </View>
              )}
            </>
          )}
        </ScrollView>

        <Modal
          visible={selectedMatch !== null}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedMatch(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.encounterDetails}>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setSelectedMatch(null)}>
                <Text style={styles.modalCloseText}>Close</Text>
              </TouchableOpacity>
              <Text style={styles.encounterTitle}>
                {selectedDisplayName
                  ? `${selectedDisplayName} — Encounter details`
                  : 'Shared encounter details'}
              </Text>

              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={styles.modalScrollContent}>
                {selectedProximityMatch ? (
                  <>
                    {selectedProximityMatch.proximityScore.lastVenue && (
                      <>
                        <Text style={styles.venueName}>
                          {selectedProximityMatch.proximityScore.lastVenue.name}
                        </Text>
                        <Text style={styles.venueAddress}>
                          {selectedProximityMatch.proximityScore.lastVenue.address},{' '}
                          {selectedProximityMatch.proximityScore.lastVenue.city}
                        </Text>
                      </>
                    )}
                    <Text style={styles.encounterMetric}>
                      Detection method:{' '}
                      {selectedProximityMatch.encounterMethod.toUpperCase()}
                    </Text>
                    <Text style={styles.encounterMetric}>
                      Encounters logged:{' '}
                      {selectedProximityMatch.proximityScore.totalEncounters}
                    </Text>
                    <Text style={styles.encounterMetric}>
                      Estimated distance:{' '}
                      {getDistanceRange(
                        selectedProximityMatch.proximityScore.averageDistance
                      )}
                    </Text>
                    <Text style={styles.encounterMetric}>
                      Time nearby:{' '}
                      {formatDuration(
                        selectedProximityMatch.proximityScore.lastEncounterDuration
                      )}
                    </Text>
                    <Text style={styles.encounterMetric}>
                      Most recent:{' '}
                      {selectedProximityMatch.proximityScore.lastEncounter.toLocaleString()}
                    </Text>
                    {(selectedProximityMatch.proximityScore.sharedLocations || []).map(
                      location => (
                        <View key={location.venueId} style={styles.sharedLocation}>
                          <Text style={styles.venueName}>{location.venue.name}</Text>
                          <Text style={styles.venueAddress}>
                            {location.venue.address}, {location.venue.city}
                          </Text>
                          <Text style={styles.encounterMetric}>
                            {location.visitCount} shared visits
                          </Text>
                        </View>
                      )
                    )}
                  </>
                ) : (
                  <Text style={styles.venueAddress}>
                    No verified shared-encounter details are available for this match.
                  </Text>
                )}

                {selectedMatch?.user.id ? (
                  <TouchableOpacity
                    style={styles.viewProfileButton}
                    onPress={() => handleOpenProfile(selectedMatch.user.id)}>
                    <UserIcon size={18} color={colors.accent} />
                    <Text style={styles.viewProfileButtonText}>View Full Profile</Text>
                  </TouchableOpacity>
                ) : null}

                {selectedProximityMatch ? (
                  <View style={styles.actionSection}>
                    {matchedEntry ? (
                      <>
                        <View style={styles.statusBanner}>
                          <Heart size={16} color={colors.accent} fill={colors.accent} />
                          <Text style={styles.statusBannerText}>
                            You and {selectedProximityDisplayName} are matched!
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.sendMessageButton}
                          onPress={() => handleOpenChat(matchedEntry.id)}>
                          <MessageCircle size={18} color="white" />
                          <Text style={styles.sendMessageButtonText} numberOfLines={1}>
                            Message {matchedEntryDisplayName}
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : selectedInteraction === 'like' ||
                      selectedInteraction === 'super_like' ? (
                      <View style={styles.statusBanner}>
                        <Heart size={16} color={colors.accent} />
                        <Text style={styles.statusBannerText}>
                          You {selectedInteraction === 'super_like' ? 'super-liked' : 'liked'}{' '}
                          {selectedProximityDisplayName} — waiting for them to like you back.
                        </Text>
                      </View>
                    ) : selectedInteraction === 'pass' ? (
                      <View style={styles.statusBanner}>
                        <Text style={styles.statusBannerText}>
                          You passed on {selectedProximityDisplayName}.
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.actionRow}>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.passButton]}
                          disabled={submittingAction !== null}
                          onPress={() =>
                            handleInteraction(
                              selectedProximityMatch.id,
                              selectedProximityDisplayName,
                              'pass'
                            )
                          }>
                          {submittingAction === 'pass' ? (
                            <ActivityIndicator size="small" color="#666" />
                          ) : (
                            <>
                              <X size={18} color="#666" />
                              <Text style={styles.passButtonText}>Pass</Text>
                            </>
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.actionButton, styles.superLikeButton]}
                          disabled={submittingAction !== null}
                          onPress={() =>
                            handleInteraction(
                              selectedProximityMatch.id,
                              selectedProximityDisplayName,
                              'super_like'
                            )
                          }>
                          {submittingAction === 'super_like' ? (
                            <ActivityIndicator size="small" color="#1976d2" />
                          ) : (
                            <>
                              <Star size={18} color="#1976d2" />
                              <Text style={styles.superLikeButtonText}>Super Like</Text>
                            </>
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.actionButton, styles.likeButton]}
                          disabled={submittingAction !== null}
                          onPress={() =>
                            handleInteraction(
                              selectedProximityMatch.id,
                              selectedProximityDisplayName,
                              'like'
                            )
                          }>
                          {submittingAction === 'like' ? (
                            <ActivityIndicator size="small" color="white" />
                          ) : (
                            <>
                              <Heart size={18} color="white" fill="white" />
                              <Text style={styles.likeButtonText}>Like</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ) : matchedEntry ? (
                  <View style={styles.actionSection}>
                    <TouchableOpacity
                      style={styles.sendMessageButton}
                      onPress={() => handleOpenChat(matchedEntry.id)}>
                      <MessageCircle size={18} color="white" />
                      <Text style={styles.sendMessageButtonText} numberOfLines={1}>
                        Message {matchedEntryDisplayName}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 12,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  nearbyStatItem: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  statText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    marginLeft: 6,
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  loadingState: {
    paddingVertical: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: '#c62828',
    textAlign: 'center',
    padding: 16,
    fontFamily: 'Inter-Medium',
  },
  section: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 16,
  },
  matchesRow: {
    paddingRight: 20,
    gap: 12,
  },
  nearbyCard: {
    width: 92,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#f8f8f8',
    borderRadius: 16,
  },
  nearbyAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 6,
  },
  nearbyName: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    marginBottom: 2,
  },
  nearbyMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nearbyMeta: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  messagesContainer: {
    backgroundColor: '#f8f8f8',
    borderRadius: 16,
    overflow: 'hidden',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  avatarPlaceholder: {
    backgroundColor: '#e8e8ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    color: colors.accent,
  },
  messageContent: {
    flex: 1,
  },
  messageName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    marginBottom: 4,
  },
  messagePreview: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  unreadPreview: {
    fontFamily: 'Inter-SemiBold',
    color: '#222',
  },
  messageTime: {
    alignItems: 'center',
    marginLeft: 8,
  },
  timeText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
    marginBottom: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
  },
  hintBox: {
    marginHorizontal: 20,
    marginBottom: 24,
    padding: 16,
    borderRadius: 14,
    backgroundColor: '#f6f6f9',
  },
  hintText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#555',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  encounterDetails: {
    backgroundColor: 'white',
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    minHeight: 260,
    maxHeight: '85%',
  },
  modalScrollContent: {
    paddingBottom: 8,
  },
  modalClose: {
    alignSelf: 'flex-end',
    padding: 8,
  },
  modalCloseText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: colors.accent,
  },
  encounterTitle: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 12,
  },
  venueName: {
    fontSize: 17,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    marginBottom: 4,
  },
  venueAddress: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 12,
  },
  encounterMetric: {
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: '#333',
    marginBottom: 8,
  },
  sharedLocation: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 12,
    marginTop: 4,
  },
  viewProfileButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f6f6f9',
    borderWidth: 1,
    borderColor: colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  viewProfileButtonText: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
    color: colors.accent,
  },
  actionSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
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
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    minHeight: 46,
  },
  passButton: {
    backgroundColor: '#f2f2f5',
  },
  passButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#555',
  },
  superLikeButton: {
    backgroundColor: '#e8f2fd',
  },
  superLikeButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#1976d2',
  },
  likeButton: {
    backgroundColor: colors.accent,
  },
  likeButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  sendMessageButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  sendMessageButtonText: {
    fontSize: 15,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
    flexShrink: 1,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f6f6f9',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  statusBannerText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#444',
    textAlign: 'center',
    flexShrink: 1,
  },
});

function getDistanceRange(distance: number): string {
  if (distance < 0) return 'unknown';
  if (distance <= 10) return 'about 0–10 m';
  if (distance <= 25) return 'about 10–25 m';
  if (distance <= 50) return 'about 25–50 m';
  if (distance <= 100) return 'about 50–100 m';
  return 'over 100 m';
}

function formatDuration(durationSeconds: number): string {
  if (!Number.isFinite(durationSeconds) || durationSeconds < 0) return 'unknown';
  if (durationSeconds < 60) return 'less than a minute';
  return `about ${Math.round(durationSeconds / 60)} minutes`;
}

function formatRelativeTime(date: Date | string): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'recently';
  const diffMs = Math.max(0, Date.now() - parsed.getTime());
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}
