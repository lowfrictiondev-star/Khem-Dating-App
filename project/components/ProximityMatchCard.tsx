import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Clock, Zap, Shield, Bluetooth, Wifi, Radar } from 'lucide-react-native';
import { ProximityMatch } from '@/hooks/useProximityMatching';

const { width: screenWidth } = Dimensions.get('window');

interface ProximityMatchCardProps {
  match: ProximityMatch;
  onPress: () => void;
}

export function ProximityMatchCard({ match, onPress }: ProximityMatchCardProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return '#4CAF50'; // Green
    if (score >= 60) return '#FF9800'; // Orange
    return '#2196F3'; // Blue
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return 'High Match';
    if (score >= 60) return 'Good Match';
    return 'Potential Match';
  };

  const getMethodIcon = () => {
    switch (match.encounterMethod) {
      case 'bluetooth':
        return <Bluetooth size={12} color="white" />;
      case 'both':
        return <Radar size={12} color="white" />;
      default:
        return <Wifi size={12} color="white" />;
    }
  };

  const getMethodLabel = () => {
    switch (match.encounterMethod) {
      case 'bluetooth':
        return 'BLE';
      case 'both':
        return 'HYBRID';
      default:
        return 'GPS';
    }
  };

  const getMethodColor = () => {
    switch (match.encounterMethod) {
      case 'bluetooth':
        return '#4CAF50';
      case 'both':
        return '#FF9800';
      default:
        return '#2196F3';
    }
  };

  const formatVenueInfo = () => {
    if (match.proximityScore.lastVenue) {
      const venue = match.proximityScore.lastVenue;
      return `${venue.name} • ${venue.city}, ${venue.state}`;
    }
    return match.location;
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <View style={styles.imageContainer}>
        <Image source={{ uri: match.photos[0] }} style={styles.image} />
        
        {/* Proximity Score Badge */}
        <View style={[styles.scoreBadge, { backgroundColor: getScoreColor(match.proximityScore.score) }]}>
          <Zap size={12} color="white" />
          <Text style={styles.scoreText}>{Math.round(match.proximityScore.score)}</Text>
        </View>

        {/* Method Badge */}
        <View style={[styles.methodBadge, { backgroundColor: getMethodColor() }]}>
          {getMethodIcon()}
          <Text style={styles.methodText}>{getMethodLabel()}</Text>
        </View>

        {/* Verification Badge */}
        {match.verified && (
          <View style={styles.verifiedBadge}>
            <Shield size={14} color="white" />
          </View>
        )}
      </View>

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.8)']}
        style={styles.gradient}
      />

      <View style={styles.content}>
        <Text style={styles.name}>{match.name}, {match.age}</Text>
        
        <View style={styles.locationRow}>
          <MapPin size={14} color="white" />
          <Text style={styles.location} numberOfLines={1}>{formatVenueInfo()}</Text>
        </View>

        {match.proximityScore.lastVenue && (
          <View style={styles.venueContainer}>
            <View style={styles.venueBadge}>
              <Text style={styles.venueCategory}>{match.proximityScore.lastVenue.category}</Text>
            </View>
          </View>
        )}

        <View style={styles.matchReasonContainer}>
          <View style={styles.matchReasonBadge}>
            <Text style={styles.matchReasonText}>{match.matchReason}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{match.proximityScore.totalEncounters}</Text>
            <Text style={styles.statLabel}>encounters</Text>
          </View>
          
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{Math.round(match.proximityScore.averageDistance)}m</Text>
            <Text style={styles.statLabel}>avg distance</Text>
          </View>
          
          <View style={styles.statItem}>
            <Clock size={12} color="rgba(255,255,255,0.8)" />
            <Text style={styles.statLabel}>
              {Math.round((Date.now() - match.proximityScore.lastEncounter.getTime()) / (1000 * 60 * 60))}h ago
            </Text>
          </View>
        </View>

        {/* Method-specific scores */}
        {match.encounterMethod !== 'gps' && match.proximityScore.bluetoothScore && (
          <View style={styles.methodScores}>
            {match.proximityScore.bluetoothScore > 0 && (
              <View style={styles.methodScore}>
                <Bluetooth size={10} color="rgba(255,255,255,0.8)" />
                <Text style={styles.methodScoreText}>BLE: {Math.round(match.proximityScore.bluetoothScore)}</Text>
              </View>
            )}
            {match.proximityScore.gpsScore && match.proximityScore.gpsScore > 0 && (
              <View style={styles.methodScore}>
                <Wifi size={10} color="rgba(255,255,255,0.8)" />
                <Text style={styles.methodScoreText}>GPS: {Math.round(match.proximityScore.gpsScore)}</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.scoreContainer}>
          <Text style={[styles.scoreLabel, { color: getScoreColor(match.proximityScore.score) }]}>
            {getScoreLabel(match.proximityScore.score)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: screenWidth - 40,
    height: 450,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  imageContainer: {
    flex: 1,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scoreBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  scoreText: {
    color: 'white',
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  methodBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  methodText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  verifiedBadge: {
    position: 'absolute',
    top: 60,
    left: 16,
    backgroundColor: '#FF4458',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '70%',
  },
  content: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
  },
  name: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  location: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: 'white',
    marginLeft: 4,
    flex: 1,
  },
  venueContainer: {
    marginBottom: 8,
  },
  venueBadge: {
    backgroundColor: 'rgba(76, 175, 80, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  venueCategory: {
    color: 'white',
    fontSize: 11,
    fontFamily: 'Inter-SemiBold',
  },
  matchReasonContainer: {
    marginBottom: 12,
  },
  matchReasonBadge: {
    backgroundColor: 'rgba(255, 68, 88, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  matchReasonText: {
    color: 'white',
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  statNumber: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  methodScores: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  methodScore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  methodScoreText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontFamily: 'Inter-Medium',
  },
  scoreContainer: {
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});