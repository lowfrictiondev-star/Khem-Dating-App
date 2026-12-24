import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';

type Conversation = Database['public']['Tables']['conversations']['Row'];
type Message = Database['public']['Tables']['messages']['Row'];

export interface ConversationWithDetails extends Conversation {
  match?: any;
  messages?: Message[];
  otherProfile?: any;
  lastMessage?: Message;
}

export interface MessageWithSender extends Message {
  sender?: any;
}

class MessagingService {
  async getConversations(profileId: string): Promise<{ conversations: ConversationWithDetails[]; error: Error | null }> {
    try {
      const { data: conversations, error } = await supabase
        .from('conversations')
        .select(`
          *,
          match:matches(
            *,
            profile1:profiles!matches_profile1_id_fkey(
              id,
              name,
              age,
              profile_photos(*)
            ),
            profile2:profiles!matches_profile2_id_fkey(
              id,
              name,
              age,
              profile_photos(*)
            )
          )
        `)
        .order('updated_at', { ascending: false });

      if (error) {
        return { conversations: [], error };
      }

      // Get last message for each conversation
      const conversationsWithDetails = await Promise.all(
        conversations?.map(async (conversation) => {
          const { data: lastMessage } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', conversation.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

          // Determine the other profile
          const match = conversation.match;
          const otherProfile = match?.profile1_id === profileId ? match?.profile2 : match?.profile1;

          return {
            ...conversation,
            lastMessage,
            otherProfile,
          };
        }) || []
      );

      return { conversations: conversationsWithDetails, error: null };
    } catch (error) {
      return { conversations: [], error: error as Error };
    }
  }

  async getMessages(conversationId: string, limit: number = 50): Promise<{ messages: MessageWithSender[]; error: Error | null }> {
    try {
      const { data: messages, error } = await supabase
        .from('messages')
        .select(`
          *,
          sender:profiles(
            id,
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

      return { messages: messages?.reverse() || [], error: null };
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
    try {
      const { data: message, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          content,
          message_type: messageType,
        })
        .select()
        .single();

      return { message, error };
    } catch (error) {
      return { message: null, error: error as Error };
    }
  }

  async markMessageAsRead(messageId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('id', messageId);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async markConversationAsRead(conversationId: string, userId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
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

  async getConversationByMatchId(matchId: string): Promise<{ conversation: Conversation | null; error: Error | null }> {
    try {
      const { data: conversation, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('match_id', matchId)
        .single();

      return { conversation, error };
    } catch (error) {
      return { conversation: null, error: error as Error };
    }
  }

  subscribeToMessages(conversationId: string, callback: (message: Message) => void) {
    return supabase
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
          callback(payload.new as Message);
        }
      )
      .subscribe();
  }

  subscribeToConversations(profileId: string, callback: (conversation: Conversation) => void) {
    return supabase
      .channel(`conversations:${profileId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
        },
        (payload) => {
          callback(payload.new as Conversation);
        }
      )
      .subscribe();
  }

  async deleteMessage(messageId: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageId);

      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async getUnreadMessageCount(profileId: string): Promise<{ count: number; error: Error | null }> {
    try {
      const { count, error } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .neq('sender_id', profileId)
        .is('read_at', null);

      return { count: count || 0, error };
    } catch (error) {
      return { count: 0, error: error as Error };
    }
  }
}

export const messagingService = new MessagingService();