import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Bell,
  Heart,
  MessageCircle,
  Zap,
  Check,
  X,
  Star,
  ChevronRight,
} from 'lucide-react-native';
import { notificationService } from '@/services/NotificationService';
import { matchingService } from '@/services/MatchingService';
import { useAuth } from '@/hooks/useAuth';
import { useProximityMatching } from '@/hooks/useProximityMatching';
import { NotificationSettings, getPublicDisplayName } from '@/types/User';
import { colors } from '@/theme/colors';

type NotificationAction = 'like' | 'pass';

interface NotificationItem {
  id: string;
  type: 'match' | 'message' | 'proximity' | 'general';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  isSuperLike?: boolean;
  actionKind?: 'incoming_like' | 'proximity';
  targetProfileId?: string;
  targetName?: string;
  interactionStatus?: string;
  isMatched?: boolean;
  isDemo?: boolean;
}

interface MatchFeedEntry {
  id: string;
  otherId: string;
  name: string;
  timestamp: Date;
}

interface LikeFeedEntry {
  id: string;
  fromId: string;
  name: string;
  interactionType: string;
  timestamp: Date;
}

interface PersistedNotificationState {
  readIds: string[];
  dismissedIds: string[];
}

function getStorageKey(userId: string): string {
  return `khem_notifications_state_${userId}`;
}

function parseSafeDate(value: Date | string | null | undefined): Date {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date() : value;
  }
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { proximityMatches, updateProximityMatches, isDemoMode } = useProximityMatching();

  const [matchItems, setMatchItems] = useState<MatchFeedEntry[]>([]);
  const [likeItems, setLikeItems] = useState<LikeFeedEntry[]>([]);
  const [interactionsByProfile, setInteractionsByProfile] = useState<Record<string, string>>({});
  const [readIds, setReadIds] = useState<string[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState<{
    notificationId: string;
    action: NotificationAction;
  } | null>(null);
  const [settings, setSettings] = useState<NotificationSettings>({
    newMatches: true,
    newMessages: true,
    proximityAlerts: true,
    pushEnabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const readIdsRef = useRef<string[]>([]);
  const dismissedIdsRef = useRef<string[]>([]);
  const submittingRef = useRef(false);
  const requestIdRef = useRef(0);

  const persistState = useCallback(
    async (nextReadIds: string[], nextDismissedIds: string[]) => {
      if (!user?.id) return;
      try {
        const payload: PersistedNotificationState = {
          readIds: nextReadIds.slice(-300),
          dismissedIds: nextDismissedIds.slice(-300),
        };
        await AsyncStorage.setItem(getStorageKey(user.id), JSON.stringify(payload));
      } catch (err) {
        console.error('Failed to persist notification state:', err);
      }
    },
    [user?.id]
  );

  const loadSettings = useCallback(() => {
    const currentSettings = notificationService.getNotificationSettings();
    setSettings(currentSettings);
  }, []);

  const loadNotifications = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!user?.id) {
      if (requestId === requestIdRef.current) {
        setMatchItems([]);
        setLikeItems([]);
        setInteractionsByProfile({});
        readIdsRef.current = [];
        dismissedIdsRef.current = [];
        setReadIds([]);
        setDismissedIds([]);
        setErrorMessage(null);
        setLoading(false);
      }
      return;
    }

    try {
      setErrorMessage(null);

      const [storedRaw, matchesResult, likesResult, interactionsResult] =
        await Promise.all([
          AsyncStorage.getItem(getStorageKey(user.id)),
          matchingService.getMatches(user.id),
          matchingService.getLikesReceived(user.id),
          matchingService.getInteractionHistory(user.id),
          updateProximityMatches(),
        ]);

      if (requestId !== requestIdRef.current) return;

      if (storedRaw) {
        try {
          const parsed = JSON.parse(storedRaw) as Partial<PersistedNotificationState>;
          const nextRead = Array.isArray(parsed.readIds) ? parsed.readIds : [];
          const nextDismissed = Array.isArray(parsed.dismissedIds)
            ? parsed.dismissedIds
            : [];
          readIdsRef.current = nextRead;
          dismissedIdsRef.current = nextDismissed;
          setReadIds(nextRead);
          setDismissedIds(nextDismissed);
        } catch {
          readIdsRef.current = [];
          dismissedIdsRef.current = [];
          setReadIds([]);
          setDismissedIds([]);
        }
      } else {
        readIdsRef.current = [];
        dismissedIdsRef.current = [];
        setReadIds([]);
        setDismissedIds([]);
      }

      const errors: string[] = [];

      if (matchesResult.error) {
        console.error('Failed to load match notifications:', matchesResult.error.message);
        errors.push('matches');
      } else {
        setMatchItems(
          matchesResult.matches
            .filter(row => Boolean(row.otherProfile?.id))
            .map(row => ({
              id: row.id,
              otherId: row.otherProfile.id,
              name: getPublicDisplayName(row.otherProfile),
              timestamp: parseSafeDate(row.matched_at),
            }))
        );
      }

      if (likesResult.error) {
        console.error('Failed to load like notifications:', likesResult.error.message);
        errors.push('likes');
      } else {
        setLikeItems(
          likesResult.likes.map(like => {
            const fromProfile = like.from_profile;
            return {
              id: String(like.id),
              fromId: like.from_profile_id,
              name: getPublicDisplayName(fromProfile),
              interactionType: like.interaction_type,
              timestamp: parseSafeDate(like.created_at),
            };
          })
        );
      }

      if (interactionsResult.error) {
        console.error(
          'Failed to load interaction history:',
          interactionsResult.error.message
        );
      } else {
        const nextMap: Record<string, string> = {};
        // Results are ordered newest-first, so keep the latest entry per profile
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

      if (errors.length > 0) {
        setErrorMessage(`Could not load ${errors.join(' or ')} right now.`);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('Failed to load notifications:', err);
      setErrorMessage('Could not load notifications right now.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [user?.id, updateProximityMatches]);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
      void loadNotifications();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadSettings, loadNotifications])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  }, [loadNotifications]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const readSet = new Set(readIds);
    const dismissedSet = new Set(dismissedIds);
    const matchedProfileIds = new Set(matchItems.map(m => m.otherId));

    const items: NotificationItem[] = [];

    for (const match of matchItems) {
      const id = `match-${match.id}`;
      if (dismissedSet.has(id)) continue;
      items.push({
        id,
        type: 'match',
        title: 'New Match!',
        message: `You and ${match.name} liked each other.`,
        timestamp: match.timestamp,
        read: readSet.has(id),
        targetProfileId: match.otherId,
        targetName: match.name,
        isMatched: true,
      });
    }

    for (const like of likeItems) {
      if (matchedProfileIds.has(like.fromId)) continue;
      if (interactionsByProfile[like.fromId] === 'pass') continue;
      const id = `like-${like.id}`;
      if (dismissedSet.has(id)) continue;
      const isSuperLike = like.interactionType === 'super_like';
      items.push({
        id,
        type: 'match',
        title: isSuperLike ? 'New Super Like!' : 'Someone Liked You',
        message: isSuperLike
          ? `${like.name} sent you a super like.`
          : `${like.name} liked your profile.`,
        timestamp: like.timestamp,
        read: readSet.has(id),
        isSuperLike,
        actionKind: 'incoming_like',
        targetProfileId: like.fromId,
        targetName: like.name,
        interactionStatus: interactionsByProfile[like.fromId],
        isMatched: false,
      });
    }

    for (const pm of proximityMatches) {
      const rawLastEncounter = pm.proximityScore?.lastEncounter;
      const parsedEncounter = rawLastEncounter ? new Date(rawLastEncounter) : null;
      const hasValidEncounter =
        parsedEncounter !== null && !Number.isNaN(parsedEncounter.getTime());
      const lastEncounter = hasValidEncounter ? parsedEncounter : new Date();
      const encounterKey = hasValidEncounter
        ? String(parsedEncounter.getTime())
        : 'recent';
      const id = `proximity-${pm.id}-${encounterKey}`;
      if (dismissedSet.has(id)) continue;
      const count = pm.proximityScore?.totalEncounters ?? 0;
      const methodLabel =
        pm.encounterMethod === 'both'
          ? 'Bluetooth and GPS'
          : pm.encounterMethod === 'bluetooth'
            ? 'Bluetooth'
            : 'GPS';
      const pmDisplayName = getPublicDisplayName(pm);
      items.push({
        id,
        type: 'proximity',
        title: 'Khem Smart Match',
        message: `Crossed paths with ${pmDisplayName} via ${methodLabel} (${count} ${count === 1 ? 'encounter' : 'encounters'}).`,
        timestamp: lastEncounter,
        read: readSet.has(id),
        actionKind: 'proximity',
        targetProfileId: pm.id,
        targetName: pmDisplayName,
        interactionStatus: interactionsByProfile[pm.id],
        isMatched: matchedProfileIds.has(pm.id),
        isDemo: Boolean(pm.isDemo || isDemoMode),
      });
    }

    return items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [
    matchItems,
    likeItems,
    proximityMatches,
    interactionsByProfile,
    readIds,
    dismissedIds,
    isDemoMode,
  ]);

  const markAsRead = useCallback(
    (notificationId: string) => {
      if (readIdsRef.current.includes(notificationId)) return;
      const nextReadIds = [...readIdsRef.current, notificationId];
      readIdsRef.current = nextReadIds;
      setReadIds(nextReadIds);
      void persistState(nextReadIds, dismissedIdsRef.current);
    },
    [persistState]
  );

  const markAllAsRead = useCallback(() => {
    const merged = Array.from(
      new Set([...readIdsRef.current, ...notifications.map(n => n.id)])
    );
    readIdsRef.current = merged;
    setReadIds(merged);
    void persistState(merged, dismissedIdsRef.current);
  }, [notifications, persistState]);

  const deleteNotification = useCallback(
    (notificationId: string) => {
      if (dismissedIdsRef.current.includes(notificationId)) return;
      const nextDismissedIds = [...dismissedIdsRef.current, notificationId];
      dismissedIdsRef.current = nextDismissedIds;
      setDismissedIds(nextDismissedIds);
      void persistState(readIdsRef.current, nextDismissedIds);
    },
    [persistState]
  );

  const handleNotificationPress = useCallback(
    (notification: NotificationItem) => {
      markAsRead(notification.id);
      if (!notification.targetProfileId) return;

      if (notification.isDemo) {
        Alert.alert(
          'Sample scenario',
          'Sample Smart Matches are only for previewing the UI and do not have a live profile.'
        );
        return;
      }

      router.push({
        pathname: '/profile/[profileId]',
        params: { profileId: notification.targetProfileId },
      } as any);
    },
    [markAsRead, router]
  );

  const handleNotificationAction = useCallback(
    async (notification: NotificationItem, action: NotificationAction) => {
      if (!user?.id || !notification.targetProfileId || submittingRef.current) return;

      if (notification.isDemo) {
        Alert.alert(
          'Sample scenario',
          'Sample Smart Matches are only for previewing the UI and are not saved.'
        );
        return;
      }

      const targetId = notification.targetProfileId;
      const targetName = notification.targetName || 'this user';

      submittingRef.current = true;
      setSubmitting({ notificationId: notification.id, action });

      try {
        const result =
          action === 'like'
            ? await matchingService.likeProfile(user.id, targetId)
            : { ...(await matchingService.passProfile(user.id, targetId)), match: null };

        if (result.error) {
          const pgCode = (result.error as { code?: string }).code;
          if (pgCode === '23505') {
            markAsRead(notification.id);
            await loadNotifications();
            Alert.alert('Already responded', `You already interacted with ${targetName}.`);
            return;
          }
          console.error(`Failed to ${action} profile:`, result.error.message);
          Alert.alert('Action failed', result.error.message || 'Please try again.');
          return;
        }

        setInteractionsByProfile(prev => ({
          ...prev,
          [targetId]: action,
        }));
        markAsRead(notification.id);

        if (action === 'pass') {
          return;
        }

        if (result.match) {
          const newMatchId = result.match.id;
          await loadNotifications();
          Alert.alert(
            "It's a Match!",
            `You and ${targetName} liked each other.`,
            [
              { text: 'Keep browsing', style: 'cancel' },
              ...(newMatchId
                ? [
                    {
                      text: 'Send Message',
                      onPress: () =>
                        router.push({
                          pathname: '/chat/[matchId]',
                          params: { matchId: newMatchId },
                        } as any),
                    },
                  ]
                : []),
            ]
          );
        } else {
          if (notification.actionKind === 'incoming_like') {
            await loadNotifications();
          }
          Alert.alert(
            'Like sent!',
            `If ${targetName} likes you back, you'll match right away.`
          );
        }
      } catch (err) {
        console.error(`Failed to ${action} profile:`, err);
        Alert.alert('Action failed', 'Please try again.');
      } finally {
        submittingRef.current = false;
        setSubmitting(null);
      }
    },
    [user?.id, markAsRead, loadNotifications, router]
  );

  const updateSetting = (key: keyof NotificationSettings, value: boolean) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    notificationService.updateNotificationSettings(newSettings);
  };

  const getNotificationIcon = (notification: NotificationItem) => {
    if (notification.isSuperLike) {
      return <Star size={20} color="#1976d2" fill="#1976d2" />;
    }
    switch (notification.type) {
      case 'match':
        return <Heart size={20} color={colors.accent} />;
      case 'message':
        return <MessageCircle size={20} color="#2196F3" />;
      case 'proximity':
        return <Zap size={20} color="#FF9800" />;
      default:
        return <Bell size={20} color="#666" />;
    }
  };

  const formatTime = (date: Date) => {
    const parsed = parseSafeDate(date);
    const diffMs = Math.max(0, Date.now() - parsed.getTime());
    const diffInMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  if (loading) {
    return (
      <LinearGradient colors={colors.gradient.hero} style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="white" />
            <Text style={styles.loadingText}>Loading notifications...</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradient.hero} style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Bell size={24} color="white" />
            <Text style={styles.title}>Notifications</Text>
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadCount}>{unreadCount}</Text>
              </View>
            )}
          </View>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllAsRead} style={styles.markAllButton}>
              <Check size={20} color="white" />
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.content}>
          {/* Notification Settings */}
          <View style={styles.settingsSection}>
            <Text style={styles.sectionTitle}>Notification Settings</Text>

            <View style={styles.settingsList}>
              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Heart size={18} color={colors.accent} />
                  <Text style={styles.settingText}>New Matches</Text>
                </View>
                <Switch
                  value={settings.newMatches}
                  onValueChange={value => updateSetting('newMatches', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <MessageCircle size={18} color="#2196F3" />
                  <Text style={styles.settingText}>New Messages</Text>
                </View>
                <Switch
                  value={settings.newMessages}
                  onValueChange={value => updateSetting('newMessages', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Zap size={18} color="#FF9800" />
                  <Text style={styles.settingText}>Smart Match Alerts</Text>
                </View>
                <Switch
                  value={settings.proximityAlerts}
                  onValueChange={value => updateSetting('proximityAlerts', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Bell size={18} color="#4CAF50" />
                  <Text style={styles.settingText}>Push Notifications</Text>
                </View>
                <Switch
                  value={settings.pushEnabled}
                  onValueChange={value => updateSetting('pushEnabled', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>
            </View>
          </View>

          {/* Notifications List */}
          <ScrollView
            style={styles.notificationsList}
            contentContainerStyle={styles.notificationsContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.accent}
              />
            }>
            <Text style={styles.sectionTitle}>Recent Notifications</Text>

            {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

            {notifications.length > 0 ? (
              notifications.map(notification => {
                const isSubmittingPass =
                  submitting?.notificationId === notification.id &&
                  submitting.action === 'pass';
                const isSubmittingLike =
                  submitting?.notificationId === notification.id &&
                  submitting.action === 'like';
                const actionsDisabled = submitting !== null;
                const canOpenProfile = Boolean(
                  notification.targetProfileId && !notification.isDemo
                );

                return (
                  <TouchableOpacity
                    key={notification.id}
                    activeOpacity={canOpenProfile ? 0.75 : 1}
                    style={[
                      styles.notificationItem,
                      !notification.read && styles.unreadNotification,
                    ]}
                    onPress={() => handleNotificationPress(notification)}>
                    <View style={styles.notificationContent}>
                      <View style={styles.notificationHeader}>
                        <View style={styles.notificationLeft}>
                          {getNotificationIcon(notification)}
                          <Text style={styles.notificationTitle}>
                            {notification.title}
                          </Text>
                        </View>
                        <View style={styles.notificationRight}>
                          {!notification.read && <View style={styles.unreadDot} />}
                          <Text style={styles.notificationTime}>
                            {formatTime(notification.timestamp)}
                          </Text>
                          <TouchableOpacity
                            onPress={() => deleteNotification(notification.id)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            style={styles.deleteButton}>
                            <X size={16} color="#999" />
                          </TouchableOpacity>
                        </View>
                      </View>

                      <View style={styles.notificationMessageRow}>
                        <Text style={styles.notificationMessage}>
                          {notification.message}
                        </Text>
                        {canOpenProfile && (
                          <ChevronRight size={16} color="#bbb" />
                        )}
                      </View>

                      {notification.actionKind && (
                        <View style={styles.actionSection}>
                          {notification.isMatched ? (
                            <View style={styles.statusPill}>
                              <Heart
                                size={14}
                                color={colors.accent}
                                fill={colors.accent}
                              />
                              <Text style={styles.statusPillText}>Matched</Text>
                            </View>
                          ) : notification.interactionStatus === 'like' ||
                            notification.interactionStatus === 'super_like' ? (
                            <View style={styles.statusPill}>
                              <Heart size={14} color={colors.accent} />
                              <Text style={styles.statusPillText}>
                                {notification.interactionStatus === 'super_like'
                                  ? 'Super-liked — waiting for them'
                                  : 'Liked — waiting for them'}
                              </Text>
                            </View>
                          ) : notification.interactionStatus === 'pass' ? (
                            <View style={styles.statusPill}>
                              <Text style={styles.statusPillText}>Passed</Text>
                            </View>
                          ) : (
                            <View style={styles.actionRow}>
                              <TouchableOpacity
                                style={[styles.actionButton, styles.passButton]}
                                disabled={actionsDisabled}
                                onPress={() =>
                                  handleNotificationAction(notification, 'pass')
                                }>
                                {isSubmittingPass ? (
                                  <ActivityIndicator size="small" color="#555" />
                                ) : (
                                  <>
                                    <X size={15} color="#555" />
                                    <Text style={styles.passButtonText}>Pass</Text>
                                  </>
                                )}
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={[styles.actionButton, styles.likeButton]}
                                disabled={actionsDisabled}
                                onPress={() =>
                                  handleNotificationAction(notification, 'like')
                                }>
                                {isSubmittingLike ? (
                                  <ActivityIndicator size="small" color="white" />
                                ) : (
                                  <>
                                    <Heart size={15} color="white" fill="white" />
                                    <Text style={styles.likeButtonText}>
                                      {notification.actionKind === 'incoming_like'
                                        ? 'Like Back'
                                        : 'Like'}
                                    </Text>
                                  </>
                                )}
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={styles.emptyState}>
                <Bell size={48} color="#ccc" />
                <Text style={styles.emptyTitle}>No notifications yet</Text>
                <Text style={styles.emptySubtext}>
                  You'll see notifications for matches, likes, and proximity alerts here
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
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
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginLeft: 8,
  },
  unreadBadge: {
    marginLeft: 8,
    backgroundColor: colors.accent,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  unreadCount: {
    color: 'white',
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  markAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  markAllText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  settingsSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 16,
  },
  settingsList: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#333',
    marginLeft: 12,
  },
  notificationsList: {
    flex: 1,
  },
  notificationsContent: {
    padding: 20,
    paddingBottom: 32,
  },
  errorText: {
    color: '#c62828',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    marginBottom: 12,
  },
  notificationItem: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  unreadNotification: {
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
  },
  notificationContent: {},
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notificationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  notificationRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notificationTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
  },
  deleteButton: {
    padding: 4,
  },
  notificationMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notificationMessage: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    lineHeight: 20,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  actionSection: {
    marginTop: 12,
    paddingTop: 12,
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
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    minHeight: 38,
  },
  passButton: {
    backgroundColor: '#f2f2f5',
  },
  passButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: '#555',
  },
  likeButton: {
    backgroundColor: colors.accent,
  },
  likeButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#f6f6f9',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#555',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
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
    lineHeight: 22,
    paddingHorizontal: 40,
  },
});
