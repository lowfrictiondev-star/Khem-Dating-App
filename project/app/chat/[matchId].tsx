import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ChevronRight,
  Send,
  Check,
  CheckCheck,
  MessageCircle,
} from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { messagingService } from '@/services/MessagingService';
import { Database } from '@/types/database';
import { User, getPublicDisplayName } from '@/types/User';
import { colors } from '@/theme/colors';

type Message = Database['public']['Tables']['messages']['Row'];

function formatMessageTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function ChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ matchId: string | string[] }>();
  const matchId = Array.isArray(params.matchId) ? params.matchId[0] : params.matchId;
  const { user } = useAuth();

  const [otherUser, setOtherUser] = useState<User | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const flatListRef = useRef<FlatList<Message>>(null);
  const sendingRef = useRef(false);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const shouldScrollToEndRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  const loadThread = useCallback(
    async (options?: { isRefresh?: boolean }) => {
      const isRefresh = options?.isRefresh ?? false;
      const requestId = ++requestIdRef.current;

      if (!isRefresh) {
        setLoading(true);
        setOtherUser(null);
        setConversationId(null);
        setMessages([]);
        shouldScrollToEndRef.current = true;
      }

      if (!matchId || !user?.id) {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setErrorMessage('Match not found.');
          setLoading(false);
        }
        return;
      }

      try {
        setErrorMessage(null);

        // Verify the match is active and belongs to this user before creating a conversation row
        const matchResult = await messagingService.getMatchWithProfile(matchId, user.id);

        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        if (matchResult.error) {
          console.error('Failed to load match profile:', matchResult.error.message);
          setErrorMessage('Could not load this match.');
          return;
        }

        if (!matchResult.otherUser) {
          setOtherUser(null);
          setConversationId(null);
          setMessages([]);
          setErrorMessage('This match is no longer active.');
          return;
        }

        setOtherUser(matchResult.otherUser);

        const convResult = await messagingService.getOrCreateConversation(matchId);

        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        if (convResult.error || !convResult.conversation) {
          console.error('Failed to open conversation:', convResult.error?.message);
          setErrorMessage(
            convResult.error?.message || 'Could not start conversation right now.'
          );
          return;
        }

        const convId = convResult.conversation.id;
        setConversationId(convId);

        const { messages: loadedMessages, error: msgError } =
          await messagingService.getMessages(convId);

        if (!mountedRef.current || requestId !== requestIdRef.current) return;

        if (msgError) {
          console.error('Failed to load messages:', msgError.message);
          setErrorMessage('Could not load messages right now.');
          return;
        }

        setMessages(loadedMessages);

        const hasUnreadIncoming = loadedMessages.some(
          msg => msg.sender_id !== user.id && !msg.read_at
        );
        if (hasUnreadIncoming) {
          const { error: readError } = await messagingService.markConversationAsRead(
            convId,
            user.id
          );
          if (readError) {
            console.error('Failed to mark messages as read:', readError.message);
          }
        }
      } catch (err) {
        console.error('Failed to load chat thread:', err);
        if (mountedRef.current && requestId === requestIdRef.current) {
          setErrorMessage('Could not load this conversation.');
        }
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [matchId, user?.id]
  );

  useEffect(() => {
    void loadThread();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadThread]);

  // Subscribe to Realtime inserts and read-receipt updates for this thread
  useEffect(() => {
    if (!conversationId || !user?.id) return;

    const unsubscribe = messagingService.subscribeToThread(
      conversationId,
      incoming => {
        setMessages(prev => {
          if (prev.some(item => item.id === incoming.id)) {
            return prev;
          }
          shouldScrollToEndRef.current = true;
          return [...prev, incoming];
        });

        if (incoming.sender_id !== user.id && !incoming.read_at) {
          void messagingService.markConversationAsRead(conversationId, user.id);
        }
      },
      updated => {
        setMessages(prev =>
          prev.map(item => (item.id === updated.id ? updated : item))
        );
      }
    );

    return unsubscribe;
  }, [conversationId, user?.id]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadThread({ isRefresh: true });
    if (mountedRef.current) {
      setRefreshing(false);
    }
  }, [loadThread]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/messages' as any);
    }
  };

  const handleOpenProfile = () => {
    if (!otherUser?.id) return;
    router.push({
      pathname: '/profile/[profileId]',
      params: { profileId: otherUser.id },
    } as any);
  };

  const handleSend = useCallback(async () => {
    const trimmed = draft.trim();
    if (!trimmed || !conversationId || !user?.id || sendingRef.current) return;

    sendingRef.current = true;
    setSending(true);

    try {
      const { message, error } = await messagingService.sendMessage(
        conversationId,
        user.id,
        trimmed
      );

      if (error || !message) {
        console.error('Failed to send message:', error?.message);
        Alert.alert('Message not sent', error?.message || 'Please try again.');
        return;
      }

      setDraft('');
      shouldScrollToEndRef.current = false;
      setMessages(prev => {
        if (prev.some(item => item.id === message.id)) {
          return prev;
        }
        return [...prev, message];
      });

      requestAnimationFrame(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      });
    } catch (err) {
      console.error('Failed to send message:', err);
      Alert.alert('Message not sent', 'Please try again.');
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) {
        setSending(false);
      }
    }
  }, [draft, conversationId, user?.id]);

  const avatarUri = Array.isArray(otherUser?.photos)
    ? otherUser.photos.find(
        (url): url is string => typeof url === 'string' && url.length > 0
      )
    : undefined;
  const otherDisplayName = otherUser ? getPublicDisplayName(otherUser) : null;
  const initial = (otherDisplayName || 'K').charAt(0).toUpperCase();
  const canSend = draft.trim().length > 0 && Boolean(conversationId) && !sending;

  const renderMessage = ({ item }: { item: Message }) => {
    const isMine = item.sender_id === user?.id;
    return (
      <View
        style={[
          styles.bubbleRow,
          isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs,
        ]}>
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
          <Text
            style={[
              styles.bubbleText,
              isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs,
            ]}>
            {item.content}
          </Text>
          <View style={styles.bubbleMeta}>
            <Text
              style={[
                styles.bubbleTime,
                isMine ? styles.bubbleTimeMine : styles.bubbleTimeTheirs,
              ]}>
              {formatMessageTime(item.created_at)}
            </Text>
            {isMine &&
              (item.read_at ? (
                <CheckCheck size={14} color="rgba(255,255,255,0.9)" />
              ) : (
                <Check size={14} color="rgba(255,255,255,0.75)" />
              ))}
          </View>
        </View>
      </View>
    );
  };

  return (
    <LinearGradient colors={colors.gradient.hero} style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <ArrowLeft size={24} color="white" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerProfileButton}
            activeOpacity={0.75}
            disabled={!otherUser?.id}
            accessibilityRole="button"
            accessibilityLabel={
              otherDisplayName
                ? `View ${otherDisplayName}'s profile`
                : 'View profile'
            }
            onPress={handleOpenProfile}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.headerAvatar} />
            ) : (
              <View style={[styles.headerAvatar, styles.headerAvatarPlaceholder]}>
                <Text style={styles.headerAvatarInitial}>{initial}</Text>
              </View>
            )}

            <View style={styles.headerText}>
              <Text style={styles.headerName} numberOfLines={1}>
                {otherDisplayName || 'Chat'}
              </Text>
              {otherUser?.location ? (
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {otherUser.location}
                </Text>
              ) : otherUser?.id ? (
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  Tap to view profile
                </Text>
              ) : null}
            </View>

            {otherUser?.id ? (
              <ChevronRight size={20} color="rgba(255,255,255,0.75)" />
            ) : null}
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.chatSurface}
          // On Android, switch to 'height' only if the keyboard overlaps the composer
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          ) : errorMessage && !conversationId ? (
            <View style={styles.centered}>
              <Text style={styles.errorText}>{errorMessage}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {errorMessage && <Text style={styles.inlineError}>{errorMessage}</Text>}

              <FlatList
                ref={flatListRef}
                data={messages}
                keyExtractor={item => item.id}
                renderItem={renderMessage}
                contentContainerStyle={[
                  styles.messagesList,
                  messages.length === 0 && styles.messagesListEmpty,
                ]}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() => {
                  if (shouldScrollToEndRef.current) {
                    shouldScrollToEndRef.current = false;
                    flatListRef.current?.scrollToEnd({ animated: false });
                  }
                }}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={handleRefresh}
                    tintColor={colors.accent}
                  />
                }
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <MessageCircle size={48} color="#ccc" />
                    <Text style={styles.emptyTitle}>
                      Say hello to {otherDisplayName || 'your match'}!
                    </Text>
                    <Text style={styles.emptySubtext}>
                      You both liked each other — break the ice.
                    </Text>
                  </View>
                }
              />

              {/* Composer */}
              <View style={styles.composer}>
                <TextInput
                  style={styles.input}
                  placeholder="Type a message..."
                  placeholderTextColor="#999"
                  value={draft}
                  onChangeText={setDraft}
                  multiline
                  maxLength={2000}
                />
                <TouchableOpacity
                  style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
                  disabled={!canSend}
                  onPress={handleSend}>
                  {sending ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Send size={18} color="white" />
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: {
    padding: 6,
    marginRight: 8,
  },
  headerProfileButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginRight: 12,
  },
  headerAvatarPlaceholder: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarInitial: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
  headerText: {
    flex: 1,
    marginRight: 8,
  },
  headerName: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.85)',
  },
  chatSurface: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    overflow: 'hidden',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: '#c62828',
    textAlign: 'center',
    marginBottom: 14,
  },
  inlineError: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
    color: '#c62828',
    textAlign: 'center',
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  retryButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  messagesListEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  bubbleRow: {
    marginBottom: 10,
    flexDirection: 'row',
  },
  bubbleRowMine: {
    justifyContent: 'flex-end',
  },
  bubbleRowTheirs: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMine: {
    backgroundColor: colors.accent,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: '#f1f1f5',
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
  },
  bubbleTextMine: {
    color: 'white',
  },
  bubbleTextTheirs: {
    color: '#222',
  },
  bubbleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  bubbleTime: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
  },
  bubbleTimeMine: {
    color: 'rgba(255,255,255,0.8)',
  },
  bubbleTimeTheirs: {
    color: '#777',
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginTop: 12,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: 'white',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#f5f5f8',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 110,
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#222',
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
});
