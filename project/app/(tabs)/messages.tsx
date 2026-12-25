import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, MessageCircle } from 'lucide-react-native';
import { mockUsers } from '@/data/mockUsers';
import { Match, Message } from '@/types/User';
import { colors } from '@/theme/colors';

// Mock conversations data
const mockConversations: (Match & { lastMessage: Message })[] = __DEV__ && Platform.OS !== 'web' ? [
  {
    id: '1',
    user: mockUsers[0],
    matchedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    lastMessage: {
      id: '1',
      text: 'Hey! Thanks for the match. How\'s your day going? 😊',
      senderId: mockUsers[0].id,
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      read: false,
    },
  },
  {
    id: '2',
    user: mockUsers[1],
    matchedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    lastMessage: {
      id: '2',
      text: 'That yoga class sounds amazing! I\'d love to join sometime',
      senderId: 'me',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      read: true,
    },
  },
  {
    id: '3',
    user: mockUsers[2],
    matchedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    lastMessage: {
      id: '3',
      text: 'Your art is incredible! Do you have a gallery?',
      senderId: mockUsers[2].id,
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
      read: true,
    },
  },
] : [];

export default function MessagesScreen() {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = mockConversations.filter(conversation =>
    conversation.user.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatTime = (date: Date) => {
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
      return `${diffInMinutes}m`;
    }
    if (diffInHours < 24) return `${diffInHours}h`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d`;
  };

  const handleConversationPress = (conversation: Match & { lastMessage: Message }) => {
    // Navigate to chat screen (would implement with router)
    console.log('Open chat with:', conversation.user.name);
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
          <Text style={styles.subtitle}>{mockConversations.length} conversations</Text>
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
          <ScrollView style={styles.conversationsList} showsVerticalScrollIndicator={false}>
            {filteredConversations.length > 0 ? (
              filteredConversations.map((conversation) => (
                <TouchableOpacity
                  key={conversation.id}
                  style={styles.conversationRow}
                  onPress={() => handleConversationPress(conversation)}>
                  <View style={styles.avatarContainer}>
                    <Image source={{ uri: conversation.user.photos[0] }} style={styles.avatar} />
                    {!conversation.lastMessage.read && conversation.lastMessage.senderId !== 'me' && (
                      <View style={styles.onlineDot} />
                    )}
                  </View>
                  
                  <View style={styles.conversationContent}>
                    <View style={styles.conversationHeader}>
                      <Text style={styles.conversationName}>{conversation.user.name}</Text>
                      <Text style={styles.conversationTime}>
                        {formatTime(conversation.lastMessage.timestamp)}
                      </Text>
                    </View>
                    
                    <View style={styles.messageRow}>
                      <Text 
                        style={[
                          styles.lastMessage,
                          !conversation.lastMessage.read && 
                          conversation.lastMessage.senderId !== 'me' && 
                          styles.unreadMessage
                        ]}
                        numberOfLines={1}>
                        {conversation.lastMessage.senderId === 'me' ? 'You: ' : ''}
                        {conversation.lastMessage.text}
                      </Text>
                      {!conversation.lastMessage.read && conversation.lastMessage.senderId !== 'me' && (
                        <View style={styles.unreadDot} />
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <MessageCircle size={64} color="#ccc" />
                <Text style={styles.emptyTitle}>
                  {searchQuery ? 'No conversations found' : 'No messages yet'}
                </Text>
                <Text style={styles.emptySubtext}>
                  {searchQuery 
                    ? 'Try searching for a different name'
                    : 'Start conversations with your Khem matches!'
                  }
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
  onlineDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#4CAF50',
    borderWidth: 2,
    borderColor: 'white',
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
    color: '#333',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    marginLeft: 8,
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