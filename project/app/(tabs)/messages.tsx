import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Search, MessageCircle } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
// Match the exact filename casing in services/ (e.g., MessagingService vs messagingservice)
import { messagingService, ConversationSummary } from '@/services/MessagingService';
import { getPublicDisplayName, getFullName } from '@/types/User';
import { colors } from '@/theme/colors';

function formatRelativeTime(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const diffMs = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestIdRef = useRef(0);

  const loadConversations = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!user?.id) {
      if (requestId === requestIdRef.current) {
        setConversations([]);
        setErrorMessage(null);
        setLoading(false);
      }
      return;
    }

    try {
      setErrorMessage(null);
      const { conversations: next, error } =
        await messagingService.getConversationsForUser(user.id);

      if (requestId !== requestIdRef.current) return;

      if (error) {
        console.error('Failed to load conversations:', error.message);
        setErrorMessage('Could not load conversations right now.');
        setConversations([]);
        return;
      }

      setConversations(next);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('Failed to load conversations:', err);
      setErrorMessage('Could not load conversations right now.');
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void loadConversations();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadConversations])
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadConversations();
    setRefreshing(false);
  }, [loadConversations]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredConversations = conversations.filter(conversation => {
    if (!normalizedQuery) return true;
    const displayNameMatch = getPublicDisplayName(conversation.otherUser)
      .toLowerCase()
      .includes(normalizedQuery);
    const fullName = getFullName(conversation.otherUser);
    const fullNameMatch = fullName
      ? fullName.toLowerCase().includes(normalizedQuery)
      : false;
    const previewMatch = (conversation.lastMessage?.content || '')
      .toLowerCase()
      .includes(normalizedQuery);
    return displayNameMatch || fullNameMatch || previewMatch;
  });

  const handleConversationPress = (conversation: ConversationSummary) => {
    router.push({
      pathname: '/chat/[matchId]',
      params: { matchId: conversation.matchId },
    } as any);
  };

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Messages</Text>
          <Text style={styles.subtitle}>
            {conversations.length}{' '}
            {conversations.length === 1 ? 'conversation' : 'conversations'}
          </Text>
        </View>

        <View style={styles.content}>
          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Search size={20} color="#999" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search conversations..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* Conversations List */}
          {loading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : (
            <ScrollView
              style={styles.conversationsList}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor={colors.accent}
                />
              }>
              {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

              {filteredConversations.length > 0 ? (
                filteredConversations.map(conversation => {
                  const avatarUri = Array.isArray(conversation.otherUser.photos)
                    ? conversation.otherUser.photos.find(
                        (url): url is string => typeof url === 'string' && url.length > 0
                      )
                    : undefined;
                  const displayName = getPublicDisplayName(conversation.otherUser);
                  const initial = displayName.charAt(0).toUpperCase();
                  const lastMessage = conversation.lastMessage;
                  const hasUnread = conversation.unreadCount > 0;
                  const previewText = lastMessage
                    ? `${lastMessage.sender_id === user?.id ? 'You: ' : ''}${lastMessage.content}`
                    : 'New match — tap to say hello!';

                  return (
                    <TouchableOpacity
                      key={conversation.matchId}
                      style={styles.conversationRow}
                      onPress={() => handleConversationPress(conversation)}>
                      <View style={styles.avatarContainer}>
                        {avatarUri ? (
                          <Image source={{ uri: avatarUri }} style={styles.avatar} />
                        ) : (
                          <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <Text style={styles.avatarInitial}>{initial}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.conversationContent}>
                        <View style={styles.conversationHeader}>
                          <Text style={styles.conversationName} numberOfLines={1}>
                            {displayName}
                          </Text>
                          <Text style={styles.conversationTime}>
                            {formatRelativeTime(conversation.sortTime)}
                          </Text>
                        </View>

                        <View style={styles.messageRow}>
                          <Text
                            style={[
                              styles.lastMessage,
                              hasUnread && styles.unreadMessage,
                            ]}
                            numberOfLines={1}>
                            {previewText}
                          </Text>
                          {hasUnread && (
                            <View style={styles.unreadBadge}>
                              <Text style={styles.unreadBadgeText}>
                                {conversation.unreadCount > 99
                                  ? '99+'
                                  : conversation.unreadCount}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={styles.emptyState}>
                  <MessageCircle size={64} color="#ccc" />
                  <Text style={styles.emptyTitle}>
                    {normalizedQuery ? 'No conversations found' : 'No messages yet'}
                  </Text>
                  <Text style={styles.emptySubtext}>
                    {normalizedQuery
                      ? 'Try searching for a different username or name'
                      : 'Start conversations with your Khem matches!'}
                  </Text>
                </View>
              )}
            </ScrollView>
          )}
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
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.8)',
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#333',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  errorText: {
    color: '#c62828',
    textAlign: 'center',
    padding: 16,
    fontFamily: 'Inter-Medium',
  },
  conversationsList: {
    flex: 1,
  },
  conversationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
  conversationContent: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  conversationName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    flex: 1,
    marginRight: 8,
  },
  conversationTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lastMessage: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    flex: 1,
  },
  unreadMessage: {
    fontFamily: 'Inter-SemiBold',
    color: '#222',
  },
  unreadBadge: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  unreadBadgeText: {
    color: 'white',
    fontSize: 11,
    fontFamily: 'Inter-Bold',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 40,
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
  },
});
