import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { Match, getPublicDisplayName } from '@/types/User';

interface MatchCardProps {
  match: Match;
  onPress: () => void;
}

export function MatchCard({ match, onPress }: MatchCardProps) {
  const timeAgo = (date: Date) => {
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));

    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  };

  const photoUri = Array.isArray(match.user.photos)
    ? match.user.photos.find((url): url is string => typeof url === 'string' && url.length > 0)
    : undefined;
  const publicName = getPublicDisplayName(match.user);
  const initial = publicName.charAt(0).toUpperCase();

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.image} />
      ) : (
        <View style={[styles.image, styles.imagePlaceholder]}>
          <Text style={styles.placeholderInitial}>{initial}</Text>
        </View>
      )}
      <View style={styles.overlay}>
        <Text style={styles.name} numberOfLines={1}>
          {publicName}
        </Text>
        <Text style={styles.timeText}>Matched {timeAgo(match.matchedAt)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    backgroundColor: '#2d2d3a',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 32,
  },
  placeholderInitial: {
    fontSize: 36,
    fontFamily: 'Inter-Bold',
    color: 'rgba(255,255,255,0.6)',
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 8,
  },
  name: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 2,
  },
  timeText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
});
