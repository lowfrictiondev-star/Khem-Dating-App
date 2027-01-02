import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
  Platform,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { SwipeCard } from '@/components/SwipeCard';
import { ProximityMatchCard } from '@/components/ProximityMatchCard';
import { User, getPublicDisplayName } from '@/types/User';
import { UserProfile } from '@/types/DatingPreferences';
import { useAuth } from '@/hooks/useAuth';
import { useProximityMatching, ProximityMatch } from '@/hooks/useProximityMatching';
import { datingPreferencesService } from '@/services/DatingPreferencesService';
import { matchingService } from '@/services/MatchingService';
import {
  Zap,
  Users,
  Settings,
  MapPin,
  Bluetooth,
  Wifi,
  Radar,
  Heart,
  Star,
  X,
  MessageCircle,
  User as UserIcon,
} from 'lucide-react-native';
import { colors } from '@/theme/colors';

const { width: screenWidth } = Dimensions.get('window');

type InteractionAction = 'like' | 'super_like' | 'pass';

interface ProfilePhotoItem {
  id?: number;
  photo_url?: string;
  is_primary?: boolean;
  photo_order?: number;
}

function mapProfileToCardUser(profile: UserProfile): User {
  const rawPhotos = Array.isArray(profile.photos) ? profile.photos : [];
  const photos = [...rawPhotos]
    .sort((a, b) => {
      if (typeof a === 'string' || typeof b === 'string') return 0;
      const photoA = a as ProfilePhotoItem;
      const photoB = b as ProfilePhotoItem;
      return (
        Number(Boolean(photoB.is_primary)) - Number(Boolean(photoA.is_primary)) ||
        (photoA.photo_order ?? 0) - (photoB.photo_order ?? 0) ||
        (photoA.id ?? 0) - (photoB.id ?? 0)
      );
    })
    .map(photo => (typeof photo === 'string' ? photo : (photo as ProfilePhotoItem)?.photo_url))
    .filter((url): url is string => Boolean(url));

  const cleanUsername =
    typeof profile.username === 'string' && !profile.username.includes('@')
      ? profile.username.trim() || null
      : null;
  const cleanName =
    typeof profile.name === 'string' && !profile.name.includes('@')
      ? profile.name.trim()
      : '';

  return {
    id: profile.id,
    username: cleanUsername,
    name: cleanName,
    age: typeof profile.age === 'number' ? profile.age : 0,
    bio: profile.bio || '',
    photos,
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    location: profile.location || '',
    occupation: profile.occupation || '',
    verified: Boolean(profile.verified),
  } as unknown as User;
}

export default function DiscoverScreen() {
  const router = useRouter();
  const { user: authUser } = useAuth();
  const {
    proximityMatches,
    updateProximityMatches,
    isTracking,
    trackingStatus,
    bluetoothStatus,
    isDemoMode,
  } = useProximityMatching();

  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showProximityMatches, setShowProximityMatches] = useState(true);
  const [selectedProximityMatch, setSelectedProximityMatch] = useState<ProximityMatch | null>(null);
  const [interactionsByProfile, setInteractionsByProfile] = useState<Record<string, string>>({});
  // Maps matched profile ID -> matches.id so chat navigation always uses the real match ID
  const [matchedProfileIds, setMatchedProfileIds] = useState<Record<string, string>>({});
  const [submittingAction, setSubmittingAction] = useState<InteractionAction | null>(null);

  const position = useRef(new Animated.ValueXY()).current;
  const rotation = useRef(new Animated.Value(0)).current;
  const submittingRef = useRef(false);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  const resetCardPosition = useCallback(() => {
    position.setValue({ x: 0, y: 0 });
    rotation.setValue(0);
  }, [position, rotation]);

  const snapCardBack = useCallback(() => {
    Animated.parallel([
      Animated.spring(position, {
        toValue: { x: 0, y: 0 },
        useNativeDriver: false,
      }),
      Animated.spring(rotation, {
        toValue: 0,
        useNativeDriver: false,
      }),
    ]).start();
  }, [position, rotation]);

  const runSwipeAnimation = useCallback(
    (toX: number, toY: number) =>
      new Promise<void>(resolve => {
        Animated.timing(position, {
          toValue: { x: toX, y: toY },
          duration: 300,
          useNativeDriver: false,
        }).start(() => resolve());
      }),
    [position]
  );

  const handleOpenChat = useCallback(
    (matchId: string) => {
      setSelectedProximityMatch(null);
      router.push({
        pathname: '/chat/[matchId]',
        params: { matchId },
      } as any);
    },
    [router]
  );

  const handleOpenProfile = useCallback(
    (profileId: string, isDemo?: boolean) => {
      if (isDemoMode || isDemo) {
        Alert.alert(
          'Sample scenario',
          'Sample Smart Matches are only for previewing the UI and do not have a live profile.'
        );
        return;
      }

      setSelectedProximityMatch(null);
      router.push({
        pathname: '/profile/[profileId]',
        params: { profileId },
      } as any);
    },
    [isDemoMode, router]
  );

  const loadDiscoverData = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!authUser?.id) {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setUsers([]);
        setInteractionsByProfile({});
        setMatchedProfileIds({});
        setUsersError(null);
        setCurrentIndex(0);
        setLoadingUsers(false);
      }
      return;
    }

    try {
      setUsersError(null);
      const [compatibleResult, matchesResult, interactionsResult] = await Promise.all([
        datingPreferencesService.getCompatibleProfiles(authUser.id),
        matchingService.getMatches(authUser.id),
        matchingService.getInteractionHistory(authUser.id),
        updateProximityMatches(),
      ]);

      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      if (compatibleResult.error) {
        console.error('Failed to load compatible profiles:', compatibleResult.error.message);
        setUsersError('Could not load profiles right now.');
        setUsers([]);
      } else {
        setUsers(compatibleResult.profiles.map(mapProfileToCardUser));
      }

      if (matchesResult.error) {
        console.error('Failed to load matches:', matchesResult.error.message);
      } else {
        const nextMatched: Record<string, string> = {};
        for (const row of matchesResult.matches) {
          if (row.otherProfile?.id && row.id) {
            nextMatched[row.otherProfile.id] = row.id;
          }
        }
        setMatchedProfileIds(nextMatched);
      }

      if (interactionsResult.error) {
        console.error('Failed to load interaction history:', interactionsResult.error.message);
      } else {
        const nextInteractions: Record<string, string> = {};
        // Results are ordered newest-first, so keep the latest entry per profile
        for (const interaction of interactionsResult.interactions) {
          if (
            interaction.to_profile_id &&
            interaction.interaction_type &&
            !(interaction.to_profile_id in nextInteractions)
          ) {
            nextInteractions[interaction.to_profile_id] = interaction.interaction_type;
          }
        }
        setInteractionsByProfile(nextInteractions);
      }

      setCurrentIndex(0);
      resetCardPosition();
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      console.error('Failed to load discover data:', err);
      setUsersError('Could not load profiles right now.');
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoadingUsers(false);
      }
    }
  }, [authUser?.id, updateProximityMatches, resetCardPosition]);

  useFocusEffect(
    useCallback(() => {
      void loadDiscoverData();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadDiscoverData])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadDiscoverData();
    if (mountedRef.current) {
      setRefreshing(false);
    }
  }, [loadDiscoverData]);

  const sendInteraction = useCallback(
    async (targetProfileId: string, action: InteractionAction) => {
      if (!authUser?.id) {
        return { match: null, error: new Error('Please sign in first.') };
      }

      if (action === 'like') {
        return matchingService.likeProfile(authUser.id, targetProfileId);
      }
      if (action === 'super_like') {
        return matchingService.superLikeProfile(authUser.id, targetProfileId);
      }
      const { error } = await matchingService.passProfile(authUser.id, targetProfileId);
      return { match: null, error };
    },
    [authUser?.id]
  );

  const handleCardAction = useCallback(
    async (action: InteractionAction) => {
      const targetUser = users[currentIndex];
      if (!targetUser || !authUser?.id || submittingRef.current) return;

      submittingRef.current = true;
      setSubmittingAction(action);

      const toX =
        action === 'like'
          ? screenWidth + 100
          : action === 'pass'
            ? -screenWidth - 100
            : 0;
      const toY = action === 'super_like' ? -screenWidth : 0;

      try {
        const [, result] = await Promise.all([
          runSwipeAnimation(toX, toY),
          sendInteraction(targetUser.id, action),
        ]);

        if (!mountedRef.current) return;

        if (result.error) {
          const pgCode = (result.error as { code?: string }).code;
          if (pgCode !== '23505') {
            console.error(`Failed to ${action} profile:`, result.error.message);
            resetCardPosition();
            Alert.alert('Action failed', result.error.message || 'Please try again.');
            return;
          }
        }

        setInteractionsByProfile(prev => ({
          ...prev,
          [targetUser.id]: action,
        }));

        if (result.match) {
          const newMatchId = result.match.id;
          if (newMatchId) {
            setMatchedProfileIds(prev => ({
              ...prev,
              [targetUser.id]: newMatchId,
            }));
          }
          Alert.alert(
            "It's a Match!",
            `You and ${getPublicDisplayName(targetUser)} liked each other.`,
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
        }

        setCurrentIndex(prev => prev + 1);
        resetCardPosition();
      } catch (err) {
        console.error(`Failed to ${action} profile:`, err);
        if (mountedRef.current) {
          resetCardPosition();
          Alert.alert('Action failed', 'Please try again.');
        }
      } finally {
        submittingRef.current = false;
        if (mountedRef.current) {
          setSubmittingAction(null);
        }
      }
    },
    [
      users,
      currentIndex,
      authUser?.id,
      runSwipeAnimation,
      sendInteraction,
      resetCardPosition,
      handleOpenChat,
    ]
  );

  const handleLike = useCallback(() => {
    void handleCardAction('like');
  }, [handleCardAction]);

  const handlePass = useCallback(() => {
    void handleCardAction('pass');
  }, [handleCardAction]);

  const handleSuperLike = useCallback(() => {
    void handleCardAction('super_like');
  }, [handleCardAction]);

  // Keep latest swipe callbacks accessible inside the memoized PanResponder
  const swipeHandlersRef = useRef({ handleLike, handlePass });
  swipeHandlersRef.current = { handleLike, handlePass };

  const panResponder = useRef(
    PanResponder.create({
      // Let child button taps and vertical bio scrolling inside SwipeCard work uninterrupted
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        !submittingRef.current &&
        Math.abs(gesture.dx) > 10 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderMove: (_, gesture) => {
        if (submittingRef.current) return;
        position.setValue({ x: gesture.dx, y: gesture.dy });
        rotation.setValue(gesture.dx / 10);
      },
      onPanResponderRelease: (_, gesture) => {
        if (submittingRef.current) return;
        if (gesture.dx > 120) {
          swipeHandlersRef.current.handleLike();
        } else if (gesture.dx < -120) {
          swipeHandlersRef.current.handlePass();
        } else {
          snapCardBack();
        }
      },
    })
  ).current;

  const handleProximityMatchPress = (match: ProximityMatch) => {
    setSelectedProximityMatch(match);
  };

  const handleProximityInteraction = async (
    pm: ProximityMatch,
    action: InteractionAction
  ) => {
    if (!authUser?.id || submittingRef.current) return;

    if (isDemoMode || pm.isDemo) {
      Alert.alert(
        'Sample scenario',
        'Sample Smart Matches are only for previewing the UI and are not saved.'
      );
      return;
    }

    const pmDisplayName = getPublicDisplayName(pm);
    submittingRef.current = true;
    setSubmittingAction(action);

    try {
      const result = await sendInteraction(pm.id, action);

      if (!mountedRef.current) return;

      if (result.error) {
        const pgCode = (result.error as { code?: string }).code;
        if (pgCode === '23505') {
          await loadDiscoverData();
          Alert.alert('Already responded', `You already interacted with ${pmDisplayName}.`);
          return;
        }
        console.error(`Failed to ${action} profile:`, result.error.message);
        Alert.alert('Action failed', result.error.message || 'Please try again.');
        return;
      }

      setInteractionsByProfile(prev => ({
        ...prev,
        [pm.id]: action,
      }));

      // Keep the swipe deck in sync if this person is also queued there
      const deckIdx = users.findIndex(u => u.id === pm.id);
      if (deckIdx !== -1) {
        setUsers(prev => prev.filter(u => u.id !== pm.id));
        if (deckIdx < currentIndex) {
          setCurrentIndex(prev => Math.max(0, prev - 1));
        }
      }

      if (action === 'pass') {
        setSelectedProximityMatch(null);
        return;
      }

      if (result.match) {
        const newMatchId = result.match.id;
        if (newMatchId) {
          setMatchedProfileIds(prev => ({
            ...prev,
            [pm.id]: newMatchId,
          }));
        }
        setSelectedProximityMatch(null);
        Alert.alert(
          "It's a Match!",
          `You and ${pmDisplayName} liked each other.`,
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
          `If ${pmDisplayName} likes you back, you'll match right away.`
        );
      }
    } catch (err) {
      console.error(`Failed to ${action} profile:`, err);
      if (mountedRef.current) {
        Alert.alert('Action failed', 'Please try again.');
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmittingAction(null);
      }
    }
  };

  const getCardStyle = (index: number) => {
    if (index === currentIndex) {
      const rotate = rotation.interpolate({
        inputRange: [-10, 0, 10],
        outputRange: ['-8deg', '0deg', '8deg'],
      });

      return {
        transform: [
          { translateX: position.x },
          { translateY: position.y },
          { rotate },
        ],
        zIndex: 10,
      };
    } else if (index === currentIndex + 1) {
      return {
        transform: [{ scale: 0.95 }],
        zIndex: 5,
      };
    } else if (index === currentIndex + 2) {
      return {
        transform: [{ scale: 0.9 }],
        zIndex: 1,
      };
    }
    return {
      opacity: 0,
      zIndex: 0,
    };
  };

  const getTrackingStatusIcon = () => {
    if (Platform.OS === 'web') return <Wifi size={16} color="white" />;
    if (trackingStatus === 'initializing') return <Settings size={16} color="white" />;
    if (bluetoothStatus.isScanning || bluetoothStatus.isAdvertising) {
      return <Bluetooth size={16} color="white" />;
    }
    if (trackingStatus === 'permission-denied' || trackingStatus === 'error') {
      return <Settings size={16} color="white" />;
    }
    return <MapPin size={16} color="white" />;
  };

  const getTrackingStatusText = () => {
    if (isDemoMode) return 'Sample scenarios (not live tracking)';
    if (Platform.OS === 'web') return 'Web Mode (GPS Only)';
    if (trackingStatus === 'initializing') return 'Starting Live Matching';
    if (trackingStatus === 'permission-denied') return 'Location Permissions Required';
    if (trackingStatus === 'error') return 'Tracking Unavailable';
    if (bluetoothStatus.isScanning && bluetoothStatus.isAdvertising) {
      return `BLE Active (${bluetoothStatus.activeDevices} devices)`;
    }
    if (bluetoothStatus.isScanning) return 'BLE Scanning';
    if (bluetoothStatus.isAdvertising) return 'BLE Advertising';
    if (isTracking) return 'GPS Tracking';
    return trackingStatus === 'active' ? 'Tracking Active' : 'Tracking Inactive';
  };

  const getDetectionMethods = () => {
    const methods = [];

    if (Platform.OS !== 'web') {
      if (bluetoothStatus.isScanning || bluetoothStatus.isAdvertising) {
        methods.push({
          icon: <Bluetooth size={14} color="white" />,
          label: 'BLE',
          active: true,
          color: '#4CAF50',
        });
      }
    }

    if (isTracking) {
      methods.push({
        icon: <MapPin size={14} color="white" />,
        label: 'GPS',
        active: true,
        color: '#2196F3',
      });
    }

    if (methods.length > 1) {
      methods.push({
        icon: <Radar size={14} color="white" />,
        label: 'HYBRID',
        active: true,
        color: '#FF9800',
      });
    }

    return methods;
  };

  const selectedMatchId = selectedProximityMatch
    ? matchedProfileIds[selectedProximityMatch.id]
    : undefined;

  const selectedInteraction = selectedProximityMatch
    ? interactionsByProfile[selectedProximityMatch.id]
    : undefined;

  const selectedProximityDisplayName = selectedProximityMatch
    ? getPublicDisplayName(selectedProximityMatch)
    : '';

  const showSmartMatchesView = showProximityMatches && proximityMatches.length > 0;
  const detectionMethods = getDetectionMethods();

  return (
    <LinearGradient colors={colors.gradient.hero} style={styles.container}>
      <SafeAreaView style={styles.container}>
        {showSmartMatchesView ? (
          <>
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Zap size={24} color="white" />
                <Text style={styles.title}>
                  {isDemoMode ? 'Sample Smart Matches' : 'Khem Smart Matches'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.toggleButton}
                onPress={() => setShowProximityMatches(false)}>
                <Users size={20} color="white" />
              </TouchableOpacity>
            </View>

            <View style={styles.statusBar}>
              <View style={styles.statusItem}>
                {getTrackingStatusIcon()}
                <Text style={styles.statusText}>{getTrackingStatusText()}</Text>
              </View>
              <Text style={styles.matchCount}>
                {proximityMatches.length} proximity{' '}
                {proximityMatches.length === 1 ? 'match' : 'matches'}
              </Text>
            </View>

            {detectionMethods.length > 0 && (
              <View style={styles.detectionMethodsContainer}>
                <Text style={styles.detectionMethodsLabel}>Detection Methods:</Text>
                <View style={styles.detectionMethods}>
                  {detectionMethods.map((method, index) => (
                    <View
                      key={index}
                      style={[styles.detectionMethod, { backgroundColor: method.color }]}>
                      {method.icon}
                      <Text style={styles.detectionMethodText}>{method.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <ScrollView
              style={styles.proximityMatchesList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.proximityMatchesContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor="white"
                />
              }>
              {proximityMatches.map(match => (
                <ProximityMatchCard
                  key={match.id}
                  match={match}
                  onPress={() => handleProximityMatchPress(match)}
                />
              ))}
            </ScrollView>
          </>
        ) : (
          <>
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Text style={styles.title}>Discover</Text>
              </View>
              <View style={styles.headerRight}>
                {proximityMatches.length > 0 && (
                  <TouchableOpacity
                    style={styles.smartMatchButton}
                    onPress={() => setShowProximityMatches(true)}>
                    <Zap size={20} color="white" />
                    <Text style={styles.smartMatchCount}>{proximityMatches.length}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.statusBar}>
              <View style={styles.statusItem}>
                {getTrackingStatusIcon()}
                <Text style={styles.statusText}>{getTrackingStatusText()}</Text>
              </View>
              {Platform.OS !== 'web' && bluetoothStatus.activeDevices > 0 && (
                <Text style={styles.deviceCount}>
                  {bluetoothStatus.activeDevices} nearby devices
                </Text>
              )}
            </View>

            {detectionMethods.length > 0 && (
              <View style={styles.detectionMethodsContainer}>
                <View style={styles.detectionMethods}>
                  {detectionMethods.map((method, index) => (
                    <View
                      key={index}
                      style={[styles.detectionMethod, { backgroundColor: method.color }]}>
                      {method.icon}
                      <Text style={styles.detectionMethodText}>{method.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {(trackingStatus === 'permission-denied' ||
              trackingStatus === 'error') && (
              <View style={styles.permissionBanner}>
                <Text style={styles.permissionText}>
                  {trackingStatus === 'permission-denied'
                    ? 'Location permissions are required to enable live matching.'
                    : 'Live matching could not be started. Check location permissions and try again.'}
                </Text>
              </View>
            )}

            {loadingUsers && users.length === 0 ? (
              <View style={styles.noMoreCards}>
                <ActivityIndicator size="large" color="white" />
              </View>
            ) : usersError && users.length === 0 ? (
              <View style={styles.noMoreCards}>
                <Text style={styles.noMoreCardsText}>Could not load profiles</Text>
                <Text style={styles.noMoreCardsSubtext}>{usersError}</Text>
                <TouchableOpacity
                  style={styles.proximityButton}
                  onPress={handleRefresh}>
                  <Text style={styles.proximityButtonText}>Try Again</Text>
                </TouchableOpacity>
              </View>
            ) : currentIndex >= users.length ? (
              <View style={styles.noMoreCards}>
                <Text style={styles.noMoreCardsText}>No more profiles!</Text>
                <Text style={styles.noMoreCardsSubtext}>
                  Check back later for new matches
                </Text>
                {proximityMatches.length > 0 && (
                  <TouchableOpacity
                    style={styles.proximityButton}
                    onPress={() => setShowProximityMatches(true)}>
                    <Zap size={20} color="white" />
                    <Text style={styles.proximityButtonText}>
                      View {proximityMatches.length} Khem Smart Matches
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleRefresh}>
                  <Text style={styles.secondaryButtonText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.cardContainer}>
                {users.slice(currentIndex, currentIndex + 3).map((cardUser, index) => {
                  const actualIndex = currentIndex + index;
                  return (
                    <Animated.View
                      key={cardUser.id}
                      style={[styles.card, getCardStyle(actualIndex)]}
                      {...(actualIndex === currentIndex ? panResponder.panHandlers : {})}>
                      <SwipeCard
                        user={cardUser}
                        onLike={handleLike}
                        onPass={handlePass}
                        onSuperLike={handleSuperLike}
                      />
                    </Animated.View>
                  );
                })}
              </View>
            )}
          </>
        )}

        <Modal
          visible={selectedProximityMatch !== null}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedProximityMatch(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.encounterDetails}>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setSelectedProximityMatch(null)}>
                <Text style={styles.modalCloseText}>Close</Text>
              </TouchableOpacity>

              {selectedProximityMatch && (
                <>
                  <Text style={styles.encounterTitle}>
                    {selectedProximityDisplayName} — Encounter details
                  </Text>

                  <ScrollView
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                    contentContainerStyle={styles.modalScrollContent}>
                    {selectedProximityMatch.proximityScore?.lastVenue && (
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

                    {selectedProximityMatch.encounterMethod && (
                      <Text style={styles.encounterMetric}>
                        Detection method:{' '}
                        {selectedProximityMatch.encounterMethod.toUpperCase()}
                      </Text>
                    )}

                    <Text style={styles.encounterMetric}>
                      Encounters logged:{' '}
                      {selectedProximityMatch.proximityScore?.totalEncounters ?? 0}
                    </Text>
                    <Text style={styles.encounterMetric}>
                      Estimated distance:{' '}
                      {getDistanceRange(
                        selectedProximityMatch.proximityScore?.averageDistance ?? -1
                      )}
                    </Text>
                    <Text style={styles.encounterMetric}>
                      Time nearby:{' '}
                      {formatDuration(
                        selectedProximityMatch.proximityScore?.lastEncounterDuration ?? 0
                      )}
                    </Text>
                    {selectedProximityMatch.proximityScore?.lastEncounter && (
                      <Text style={styles.encounterMetric}>
                        Most recent:{' '}
                        {formatFullTimestamp(selectedProximityMatch.proximityScore.lastEncounter)}
                      </Text>
                    )}

                    {selectedProximityMatch.id ? (
                      <TouchableOpacity
                        style={styles.viewProfileButton}
                        onPress={() =>
                          handleOpenProfile(
                            selectedProximityMatch.id,
                            selectedProximityMatch.isDemo
                          )
                        }>
                        <UserIcon size={18} color={colors.accent} />
                        <Text style={styles.viewProfileButtonText}>View Full Profile</Text>
                      </TouchableOpacity>
                    ) : null}

                    <View style={styles.actionSection}>
                      {selectedMatchId ? (
                        <>
                          <View style={styles.statusBanner}>
                            <Heart size={16} color={colors.accent} fill={colors.accent} />
                            <Text style={styles.statusBannerText}>
                              You and {selectedProximityDisplayName} are matched!
                            </Text>
                          </View>
                          <TouchableOpacity
                            style={styles.sendMessageButton}
                            onPress={() => handleOpenChat(selectedMatchId)}>
                            <MessageCircle size={18} color="white" />
                            <Text style={styles.sendMessageButtonText} numberOfLines={1}>
                              Message {selectedProximityDisplayName}
                            </Text>
                          </TouchableOpacity>
                        </>
                      ) : selectedInteraction === 'like' ||
                        selectedInteraction === 'super_like' ? (
                        <View style={styles.statusBanner}>
                          <Heart size={16} color={colors.accent} />
                          <Text style={styles.statusBannerText}>
                            You{' '}
                            {selectedInteraction === 'super_like' ? 'super-liked' : 'liked'}{' '}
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
                              handleProximityInteraction(selectedProximityMatch, 'pass')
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
                              handleProximityInteraction(
                                selectedProximityMatch,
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
                              handleProximityInteraction(selectedProximityMatch, 'like')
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
                  </ScrollView>
                </>
              )}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginLeft: 8,
  },
  toggleButton: {
    padding: 8,
  },
  smartMatchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  smartMatchCount: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  matchCount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  deviceCount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  detectionMethodsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  detectionMethodsLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    marginBottom: 6,
  },
  detectionMethods: {
    flexDirection: 'row',
    gap: 8,
  },
  detectionMethod: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  detectionMethodText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  permissionBanner: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 12,
  },
  permissionText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
  },
  cardContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    position: 'absolute',
  },
  proximityMatchesList: {
    flex: 1,
  },
  proximityMatchesContent: {
    padding: 20,
  },
  noMoreCards: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  noMoreCardsText: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 8,
    textAlign: 'center',
  },
  noMoreCardsSubtext: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginBottom: 20,
  },
  proximityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
  },
  proximityButtonText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
  },
  secondaryButton: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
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

function formatFullTimestamp(date: Date | string): string {
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime()) ? 'recently' : parsed.toLocaleString();
}
