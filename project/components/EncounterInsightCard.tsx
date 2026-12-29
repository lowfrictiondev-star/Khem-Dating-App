import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Clock, Zap, Bluetooth, Wifi, Radar } from 'lucide-react-native';
import { ProximityScore } from '@/services/ProximityService';
import { User, getPublicDisplayName } from '@/types/User';

const { width: screenWidth } = Dimensions.get('window');

interface EncounterInsightCardProps {
  score: ProximityScore;
  user: User;
}

export function EncounterInsightCard({ score, user }: EncounterInsightCardProps) {
  const getScoreColor = (scoreValue: number) => {
    if (scoreValue >= 80) return '#4CAF50'; // Green
    if (scoreValue >= 60) return '#FF9800'; // Orange
    return '#2196F3'; // Blue
  };

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));

    if (diffInHours < 24) return 'Recently';
    if (diffInHours < 24 * 7) return 'This week';
    return 'Earlier';
  };

  const getVenueInfo = () => {
    if (score.lastVenue) {
      return {
        name: 'Shared public-place activity',
        location: 'Specific place details are hidden before a mutual connection',
        category: 'Public venue',
      };
    }
    return {
      name: 'Possible shared public-place activity',
      location: 'Specific place details are hidden before a mutual connection',
      category: 'Public venue',
    };
  };

  const getEncounterFrequency = () => {
    if (score.totalEncounters >= 4) return 'Several';
    if (score.totalEncounters >= 2) return 'A few';
    return 'Once';
  };

  const getProximityBand = () => {
    if (score.proximityScore >= 75) return 'Close';
    if (score.proximityScore >= 45) return 'Nearby';
    return 'In the area';
  };

  const getDurationBand = () => {
    if (score.lastEncounterDuration >= 600) return 'Longer';
    if (score.lastEncounterDuration >= 180) return 'A few minutes';
    return 'Brief';
  };

  const venue = getVenueInfo();

  const getDetectionMethodInfo = () => {
    const hasGPS = score.gpsScore && score.gpsScore > 0;
    const hasBLE = score.bluetoothScore && score.bluetoothScore > 0;

    if (hasGPS && hasBLE) {
      return {
        icon: <Radar size={16} color="#FF9800" />,
        label: 'Hybrid Detection',
        color: '#FF9800',
        description: 'GPS + Bluetooth BLE',
      };
    } else if (hasBLE) {
      return {
        icon: <Bluetooth size={16} color="#4CAF50" />,
        label: 'Bluetooth BLE',
        color: '#4CAF50',
        description: 'Close proximity detection',
      };
    } else {
      return {
        icon: <Wifi size={16} color="#2196F3" />,
        label: 'GPS Location',
        color: '#2196F3',
        description: 'Location-based detection',
      };
    }
  };

  const detectionMethod = getDetectionMethodInfo();
  const photoUri = Array.isArray(user.photos)
    ? user.photos.find((url): url is string => typeof url === 'string' && url.length > 0)
    : undefined;
  const publicName = getPublicDisplayName(user);
  const initial = publicName.charAt(0).toUpperCase();

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={['#f8f9fa', '#ffffff']}
        style={styles.cardBackground}
      />

      {/* Header with user info */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>
          )}
          <View style={styles.userDetails}>
            <Text style={styles.userName}>{publicName}</Text>
            {typeof user.age === 'number' && user.age > 0 && (
              <Text style={styles.userAge}>{user.age} years old</Text>
            )}
          </View>
        </View>

        <View style={[styles.scoreBadge, { backgroundColor: getScoreColor(score.score) }]}>
          <Zap size={16} color="white" />
          <Text style={styles.scoreText}>{Math.round(score.score)}</Text>
        </View>
      </View>

      {/* Detection Method */}
      <View style={styles.detectionMethodSection}>
        <View style={styles.detectionMethodHeader}>
          {detectionMethod.icon}
          <Text style={styles.detectionMethodTitle}>{detectionMethod.label}</Text>
        </View>
        <Text style={styles.detectionMethodDescription}>{detectionMethod.description}</Text>

        {/* Method-specific scores */}
        <View style={styles.methodScores}>
          {score.gpsScore && score.gpsScore > 0 && (
            <View style={styles.methodScore}>
              <Wifi size={14} color="#2196F3" />
              <Text style={styles.methodScoreText}>GPS: {Math.round(score.gpsScore)}</Text>
            </View>
          )}
          {score.bluetoothScore && score.bluetoothScore > 0 && (
            <View style={styles.methodScore}>
              <Bluetooth size={14} color="#4CAF50" />
              <Text style={styles.methodScoreText}>BLE: {Math.round(score.bluetoothScore)}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Venue Information */}
      <View style={styles.venueSection}>
        <View style={styles.venueHeader}>
          <MapPin size={18} color="#FF4458" />
          <Text style={styles.venueName}>{venue.name}</Text>
        </View>
        <Text style={styles.venueLocation}>{venue.location}</Text>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{venue.category}</Text>
        </View>
      </View>

      {/* Encounter Stats */}
      <View style={styles.statsSection}>
        <View style={styles.statRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{getEncounterFrequency()}</Text>
            <Text style={styles.statLabel}>Shared times</Text>
          </View>

          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{getProximityBand()}</Text>
            <Text style={styles.statLabel}>Estimated proximity</Text>
          </View>

          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{getDurationBand()}</Text>
            <Text style={styles.statLabel}>Time nearby</Text>
          </View>
        </View>
      </View>

      {/* Last Encounter */}
      <View style={styles.lastEncounterSection}>
        <View style={styles.lastEncounterHeader}>
          <Clock size={16} color="#666" />
          <Text style={styles.lastEncounterTitle}>Most recent activity</Text>
        </View>
        <Text style={styles.lastEncounterTime}>{formatTimeAgo(score.lastEncounter)}</Text>
      </View>

      {/* Score Breakdown */}
      <View style={styles.scoreBreakdown}>
        <Text style={styles.scoreBreakdownTitle}>Match Score Breakdown</Text>

        <View style={styles.scoreBar}>
          <View style={styles.scoreBarLabel}>
            <Text style={styles.scoreBarText}>Frequency</Text>
            <Text style={styles.scoreBarValue}>{Math.round(score.frequencyScore)}</Text>
          </View>
          <View style={styles.scoreBarTrack}>
            <View
              style={[
                styles.scoreBarFill,
                {
                  width: `${score.frequencyScore}%`,
                  backgroundColor: '#4CAF50',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.scoreBar}>
          <View style={styles.scoreBarLabel}>
            <Text style={styles.scoreBarText}>Proximity</Text>
            <Text style={styles.scoreBarValue}>{Math.round(score.proximityScore)}</Text>
          </View>
          <View style={styles.scoreBarTrack}>
            <View
              style={[
                styles.scoreBarFill,
                {
                  width: `${score.proximityScore}%`,
                  backgroundColor: '#2196F3',
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.scoreBar}>
          <View style={styles.scoreBarLabel}>
            <Text style={styles.scoreBarText}>Recency</Text>
            <Text style={styles.scoreBarValue}>{Math.round(score.recencyScore)}</Text>
          </View>
          <View style={styles.scoreBarTrack}>
            <View
              style={[
                styles.scoreBarFill,
                {
                  width: `${score.recencyScore}%`,
                  backgroundColor: '#FF9800',
                },
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: screenWidth - 40,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
    position: 'relative',
  },
  cardBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  avatarPlaceholder: {
    backgroundColor: '#2d2d3a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: 'rgba(255,255,255,0.75)',
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 2,
  },
  userAge: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  scoreText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-Bold',
  },
  detectionMethodSection: {
    marginBottom: 20,
    padding: 16,
    backgroundColor: '#f0f8ff',
    borderRadius: 12,
  },
  detectionMethodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  detectionMethodTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginLeft: 8,
  },
  detectionMethodDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 12,
  },
  methodScores: {
    flexDirection: 'row',
    gap: 16,
  },
  methodScore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  methodScoreText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
  },
  venueSection: {
    marginBottom: 20,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
  },
  venueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  venueName: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  venueLocation: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  categoryText: {
    color: '#1976d2',
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
  },
  statsSection: {
    marginBottom: 20,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
  },
  lastEncounterSection: {
    marginBottom: 20,
    padding: 12,
    backgroundColor: '#fff3e0',
    borderRadius: 12,
  },
  lastEncounterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  lastEncounterTitle: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#666',
    marginLeft: 6,
  },
  lastEncounterTime: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 2,
  },
  lastEncounterAgo: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  scoreBreakdown: {},
  scoreBreakdownTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 12,
  },
  scoreBar: {
    marginBottom: 12,
  },
  scoreBarLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  scoreBarText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  scoreBarValue: {
    fontSize: 14,
    fontFamily: 'Inter-Bold',
    color: '#333',
  },
  scoreBarTrack: {
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: 4,
  },
});
