import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MatchCard } from '@/components/MatchCard';
import { mockUsers } from '@/data/mockUsers';
import { Match } from '@/types/User';
import { Heart, MessageCircle, Users } from 'lucide-react-native';
import { colors } from '@/theme/colors';

// Mock matches data
const mockMatches: Match[] = [
  {
    id: '1',
    user: mockUsers[0],
    matchedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
  },
  {
    id: '2',
    user: mockUsers[1],
    matchedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
  },
  {
    id: '3',
    user: mockUsers[2],
    matchedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
  },
];

export default function MatchesScreen() {
  const handleMatchPress = (match: Match) => {
    // Navigate to chat screen (would implement with router)
    console.log('Open chat with:', match.user.name);
  };

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Matches</Text>
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Heart size={16} color="white" />
              <Text style={styles.statText}>{mockMatches.length} matches</Text>
            </View>
          </View>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* New Matches Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>New Matches</Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.matchesRow}>
              {mockMatches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  onPress={() => handleMatchPress(match)}
                />
              ))}
            </ScrollView>
          </View>

          {/* Messages Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Messages</Text>
            <View style={styles.messagesContainer}>
              {mockMatches.map((match) => (
                <TouchableOpacity
                  key={match.id}
                  style={styles.messageRow}
                  onPress={() => handleMatchPress(match)}>
                  <Image source={{ uri: match.user.photos[0] }} style={styles.avatar} />
                  <View style={styles.messageContent}>
                    <Text style={styles.messageName}>{match.user.name}</Text>
                    <Text style={styles.messagePreview}>
                      Say hello to your new match! 👋
                    </Text>
                  </View>
                  <View style={styles.messageTime}>
                    <Text style={styles.timeText}>2h</Text>
                    <View style={styles.unreadDot} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Empty State for no matches */}
          {mockMatches.length === 0 && (
            <View style={styles.emptyState}>
              <Users size={64} color="rgba(255,255,255,0.6)" />
              <Text style={styles.emptyTitle}>No matches yet</Text>
              <Text style={styles.emptySubtext}>
                Keep swiping to find your perfect match!
              </Text>
            </View>
          )}
        </ScrollView>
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
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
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
  messageTime: {
    alignItems: 'center',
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
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'rgba(255,255,255,0.8)',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
  },
});