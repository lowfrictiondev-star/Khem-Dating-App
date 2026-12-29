import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';
import { User } from '@/types/User';
import { matchingService } from './MatchingService';

type Conversation = Database['public']['Tables']['conversations']['Row'];
type Message = Database['public']['Tables']['messages']['Row'];

export interface ConversationWithDetails extends Conversation {
  match?: any;
  messages?: Message[];
  otherProfile?: any;
  lastMessage?: Message | null;
  unreadCount?: number;
}

export interface MessageWithSender extends Message {
  sender?: any;
}

export interface MatchMessageSummary {
  conversationId: string;
  lastMessage: Message | null;
  unreadCount: number;
  updatedAt: string;
}

export interface ConversationSummary {
  matchId: string;
  conversationId: string | null;
  otherUser: User;
  matchedAt: Date;
  lastMessage: Message | null;
  unreadCount: number;
  sortTime: Date;
}

interface ProfilePhotoRow {
  id?: number;
  photo_url?: string;
  is_primary?: boolean;
  photo_order?: number;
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

function sanitizeJoinedProfile(raw: any) {
  if (!raw || typeof raw !== 'object') return raw;
  return {
    ...raw,
    username: sanitizeUsername(raw.username),
    name: sanitizeName(raw.name),
  };
}

function parseSafeDate(value: string | null | undefined, fallback = new Date()): Date {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return fallback;
}

function extractPhotoUrls(profile: Record<string, any>): string[] {
  const rawPhotos: ProfilePhotoRow[] = Array.isArray(profile.profile_photos)
    ? profile.profile_photos
    : [];

  const sortedUrls = [...rawPhotos]
    .sort(
      (a, b) =>
        Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) ||
        (a.photo_order ?? 0) - (b.photo_order ?? 0) ||
        (a.id ?? 0) - (b.id ?? 0)
    )
    .map((photo) => photo.photo_url)
    .filter((url): url is string => Boolean(url));

  if (sortedUrls.length > 0) {
    return sortedUrls;
  }

  return Array.isArray(profile.photos)
    ? profile.photos
        .map((photo: string | ProfilePhotoRow) =>
          typeof photo === 'string' ? photo : photo?.photo_url
        )
        .filter((url: string | undefined): url is string => Boolean(url))
    : [];
}

export function mapProfileRowToUser(profile: Record<string, any>): User {
  const cleanName =
    sanitizeName(profile.name) ||
    sanitizeName(profile.full_name) ||
    sanitizeName(profile.display_name);

  return {
    ...profile,
    id: profile.id,
    username: sanitizeUsername(profile.username),
    name: cleanName,
    age: typeof profile.age === 'number' ? profile.age : 0,
    bio: profile.bio || '',
    photos: extractPhotoUrls(profile),
    interests: Array.isArray(profile.interests) ? profile.interests : [],
    location: profile.location_name || profile.location || '',
    occupation: profile.occupation || '',
    verified: Boolean(profile.verified),
  } as unknown as User;
}

class MessagingService {
  private get client() {
    if (!supabase) {
      throw new Error('Supabase is not configured');
    }

    return supabase;
  }

  async getConversations(
    profileId: string
  ): Promise<{ conversations: ConversationWithDetails[]; error: Error | null }> {
    try {
      const { data: conversations, error } = await this.client
        .from('conversations')
        .select(`
          *,
          match:matches(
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
          )
        `)
        .order('updated_at', { ascending: false });

      if (error) {
        return { conversations: [], error };
      }

      // Guard against inactive matches or conversations not belonging to this user
      const userConversations = (conversations || []).filter((conversation: any) => {
        const match = Array.isArray(conversation.match)
          ? conversation.match[0]
          : conversation.match;
        if (!match || match.is_active === false) {
          return false;
        }
        return match.profile1_id === profileId || match.profile2_id === profileId;
      });

      if (userConversations.length === 0) {
        return { conversations: [], error: null };
      }

      // Single batched message query instead of N+1 per conversation
      const convIds = userConversations.map((c: any) => c.id);
      const { data: messages, error: msgError } = await this.client
        .from('messages')
        .select('*')
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false });

      if (msgError) {
        return { conversations: [], error: msgError };
      }

      const lastMessageByConv = new Map<string, Message>();
      const unreadCountByConv = new Map<string, number>();

      for (const row of (messages || []) as Message[]) {
        if (!lastMessageByConv.has(row.conversation_id)) {
          lastMessageByConv.set(row.conversation_id, row);
        }
        if (row.sender_id !== profileId && !row.read_at) {
          unreadCountByConv.set(
            row.conversation_id,
            (unreadCountByConv.get(row.conversation_id) ?? 0) + 1
          );
        }
      }

      const conversationsWithDetails: ConversationWithDetails[] = userConversations.map(
        (conversation: any) => {
          const match = Array.isArray(conversation.match)
            ? conversation.match[0]
            : conversation.match;
          const profile1 = sanitizeJoinedProfile(match?.profile1);
          const profile2 = sanitizeJoinedProfile(match?.profile2);
          const sanitizedMatch = match ? { ...match, profile1, profile2 } : match;
          const rawOther =
            match?.profile1_id === profileId ? profile2 : profile1;

          return {
            ...conversation,
            match: sanitizedMatch,
            lastMessage: lastMessageByConv.get(conversation.id) ?? null,
            unreadCount: unreadCountByConv.get(conversation.id) ?? 0,
            otherProfile:
              rawOther && typeof rawOther === 'object'
                ? {
                    ...rawOther,
                    location: rawOther.location_name || rawOther.location || '',
                    photos: extractPhotoUrls(rawOther),
                  }
                : null,
          };
        }
      );

      return { conversations: conversationsWithDetails, error: null };
    } catch (error) {
      return { conversations: [], error: error as Error };
    }
  }

  async getMessageSummariesForMatches(
    matchIds: string[],
    currentProfileId: string
  ): Promise<{ summaries: Record<string, MatchMessageSummary>; error: Error | null }> {
    try {
      if (matchIds.length === 0) {
        return { summaries: {}, error: null };
      }

      const { data: conversations, error: convError } = await this.client
        .from('conversations')
        .select('*')
        .in('match_id', matchIds);

      if (convError) {
        return { summaries: {}, error: convError };
      }

      const convRows = (conversations || []) as Conversation[];
      if (convRows.length === 0) {
        return { summaries: {}, error: null };
      }

      const convIds = convRows.map((c) => c.id);
      const { data: messages, error: msgError } = await this.client
        .from('messages')
        .select('*')
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false });

      if (msgError) {
        return { summaries: {}, error: msgError };
      }

      const lastMessageByConv = new Map<string, Message>();
      const unreadCountByConv = new Map<string, number>();

      for (const row of (messages || []) as Message[]) {
        if (!lastMessageByConv.has(row.conversation_id)) {
          lastMessageByConv.set(row.conversation_id, row);
        }
        if (row.sender_id !== currentProfileId && !row.read_at) {
          unreadCountByConv.set(
            row.conversation_id,
            (unreadCountByConv.get(row.conversation_id) ?? 0) + 1
          );
        }
      }

      const summaries: Record<string, MatchMessageSummary> = {};
      for (const conv of convRows) {
        const lastMessage = lastMessageByConv.get(conv.id) ?? null;
        summaries[conv.match_id] = {
          conversationId: conv.id,
          lastMessage,
          unreadCount: unreadCountByConv.get(conv.id) ?? 0,
          updatedAt: lastMessage?.created_at || conv.updated_at || conv.created_at,
        };
      }

      return { summaries, error: null };
    } catch (error) {
      return { summaries: {}, error: error as Error };
    }
  }

  // Returns all active matches (even before a conversation row exists), sorted by latest activity
  async getConversationsForUser(
    profileId: string
  ): Promise<{ conversations: ConversationSummary[]; error: Error | null }> {
    try {
      const { matches, error: matchesError } = await matchingService.getMatches(profileId);
      if (matchesError) {
        return { conversations: [], error: matchesError };
      }

      const activeMatches = matches.filter((row) => Boolean(row.otherProfile));
      if (activeMatches.length === 0) {
        return { conversations: [], error: null };
      }

      const matchIds = activeMatches.map((row) => row.id);
      const { summaries, error: summaryError } = await this.getMessageSummariesForMatches(
        matchIds,
        profileId
      );

      if (summaryError) {
        return { conversations: [], error: summaryError };
      }

      const conversations: ConversationSummary[] = activeMatches
        .map((row) => {
          const summary = summaries[row.id];
          const matchedAt = parseSafeDate(row.matched_at);
          const sortTime = summary?.lastMessage?.created_at
            ? parseSafeDate(summary.lastMessage.created_at, matchedAt)
            : summary?.updatedAt
              ? parseSafeDate(summary.updatedAt, matchedAt)
              : matchedAt;

          return {
            matchId: row.id,
            conversationId: summary?.conversationId ?? null,
            otherUser: mapProfileRowToUser(row.otherProfile),
            matchedAt,
            lastMessage: summary?.lastMessage ?? null,
            unreadCount: summary?.unreadCount ?? 0,
            sortTime,
          };
        })
        .sort((a, b) => b.sortTime.getTime() - a.sortTime.getTime());

      return { conversations, error: null };
    } catch (error) {
      return { conversations: [], error: error as Error };
    }
  }

  async getMatchWithProfile(
    matchId: string,
    currentProfileId: string
  ): Promise<{ otherUser: User | null; matchedAt: Date | null; error: Error | null }> {
    try {
      const { data, error } = await this.client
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
        .eq('id', matchId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) {
        return { otherUser: null, matchedAt: null, error };
      }

      if (
        !data ||
        (data.profile1_id !== currentProfileId && data.profile2_id !== currentProfileId)
      ) {
        return { otherUser: null, matchedAt: null, error: null };
      }

      const rawOther =
        data.profile1_id === currentProfileId ? data.profile2 : data.profile1;

      if (!rawOther) {
        return { otherUser: null, matchedAt: null, error: null };
      }

      return {
        otherUser: mapProfileRowToUser(rawOther as Record<string, any>),
        matchedAt: parseSafeDate(data.matched_at),
        error: null,
      };
    } catch (error) {
      return { otherUser: null, matchedAt: null, error: error as Error };
    }
  }

  async getMessages(
    conversationId: string,
    limit: number = 50
  ): Promise<{ messages: MessageWithSender[]; error: Error | null }> {
    try {
      const { data: messages, error } = await this.client
        .from('messages')
        .select(`
          *,
          sender:profiles(
            id,
            username,
            name,
            profile_photos(*)
          )
        `)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        return { messages: [], error };
      }

      const sanitizedMessages: MessageWithSender[] = [...(messages || [])]
        .reverse()
        .map((msg: any) => {
          const rawSender = Array.isArray(msg.sender) ? msg.sender[0] : msg.sender;
          return {
            ...msg,
            sender: sanitizeJoinedProfile(rawSender),
          };
        });

      return { messages: sanitizedMessages, error: null };
    } catch (error) {
      return { messages: [], error: error as Error };
    }
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    content: string,
    messageType: 'text' | 'image' | 'gif' = 'text'
  ): Promise<{ message: Message | null; error: Error | null }> {
    const trimmed = content.trim();
    if (!trimmed) {
      return { message: null, error: new Error('Message cannot be empty') };
    }

    try {
      const { data: message, error } = await this.client
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          content: trimmed,
          message_type: messageType,
        })
        .select('*')
        .single();

      if (error) {
        return { message: null, error };
      }

      // Best-effort bump of conversations.updated_at in case no DB trigger handles it
      try {
        await this.client
          .from('conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId);
      } catch {
        // Non-fatal if RLS disallows direct conversation updates
      }

      return { message, error: null };
    } catch (error) {
      return { message: null, error: error as Error };
    }
  }

  async markMessageAsRead(messageId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await this.client
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('id', messageId);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async markConversationAsRead(
    conversationId: string,
    userId: string
  ): Promise<{ error: Error | null }> {
    try {
      const { error } = await this.client
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .neq('sender_id', userId)
        .is('read_at', null);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async getConversationByMatchId(
    matchId: string
  ): Promise<{ conversation: Conversation | null; error: Error | null }> {
    try {
      const { data: conversation, error } = await this.client
        .from('conversations')
        .select('*')
        .eq('match_id', matchId)
        .maybeSingle();

      return { conversation: conversation || null, error };
    } catch (error) {
      return { conversation: null, error: error as Error };
    }
  }

  async getOrCreateConversation(
    matchId: string
  ): Promise<{ conversation: Conversation | null; error: Error | null }> {
    try {
      const { conversation: existing, error: fetchError } =
        await this.getConversationByMatchId(matchId);

      if (fetchError) {
        return { conversation: null, error: fetchError };
      }

      if (existing) {
        return { conversation: existing, error: null };
      }

      const { data: created, error: insertError } = await this.client
        .from('conversations')
        .insert({ match_id: matchId })
        .select('*')
        .single();

      if (insertError) {
        // Handle race if both matched users open the thread at the same time
        if ((insertError as { code?: string }).code === '23505') {
          const { conversation: retryRow, error: retryError } =
            await this.getConversationByMatchId(matchId);
          if (retryError || !retryRow) {
            return { conversation: null, error: retryError || insertError };
          }
          return { conversation: retryRow, error: null };
        }
        return { conversation: null, error: insertError };
      }

      return { conversation: created, error: null };
    } catch (error) {
      return { conversation: null, error: error as Error };
    }
  }

  subscribeToMessages(conversationId: string, callback: (message: Message) => void) {
    return this.client
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.new) {
            callback(payload.new as Message);
          }
        }
      )
      .subscribe();
  }

  subscribeToThread(
    conversationId: string,
    onInsert: (message: Message) => void,
    onUpdate?: (message: Message) => void
  ): () => void {
    const client = supabase;
    if (!client) {
      return () => {};
    }

    const channel = client
      .channel(`thread:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.new) {
            onInsert(payload.new as Message);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (onUpdate && payload.new) {
            onUpdate(payload.new as Message);
          }
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }

  subscribeToConversations(
    profileId: string,
    callback: (conversation: Conversation) => void
  ) {
    return this.client
      .channel(`conversations:${profileId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversations',
        },
        (payload) => {
          if (payload.new) {
            callback(payload.new as Conversation);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
        },
        (payload) => {
          if (payload.new) {
            callback(payload.new as Conversation);
          }
        }
      )
      .subscribe();
  }

  async deleteMessage(messageId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await this.client
        .from('messages')
        .delete()
        .eq('id', messageId);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async getUnreadMessageCount(
    profileId: string
  ): Promise<{ count: number; error: Error | null }> {
    try {
      const { data: matches, error: matchesError } = await this.client
        .from('matches')
        .select('id')
        .or(`profile1_id.eq.${profileId},profile2_id.eq.${profileId}`)
        .eq('is_active', true);

      if (matchesError) {
        return { count: 0, error: matchesError };
      }

      const matchIds = (matches || []).map((m) => m.id);
      if (matchIds.length === 0) {
        return { count: 0, error: null };
      }

      const { data: conversations, error: convError } = await this.client
        .from('conversations')
        .select('id')
        .in('match_id', matchIds);

      if (convError) {
        return { count: 0, error: convError };
      }

      const convIds = (conversations || []).map((c) => c.id);
      if (convIds.length === 0) {
        return { count: 0, error: null };
      }

      const { count, error } = await this.client
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .in('conversation_id', convIds)
        .neq('sender_id', profileId)
        .is('read_at', null);

      return { count: count || 0, error };
    } catch (error) {
      return { count: 0, error: error as Error };
    }
  }
}

export const messagingService = new MessagingService();
