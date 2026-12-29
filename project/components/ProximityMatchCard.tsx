import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  MapPin,
  Clock,
  Zap,
  Shield,
  Bluetooth,
  Wifi,
  Radar,
  Heart,
  Star,
  X,
} from 'lucide-react-native';
import { ProximityMatch } from '@/hooks/useProximityMatching';
import { getPublicDisplayName } from '@/types/User';
import { colors } from '@/theme/colors';

const { width: screenWidth } = Dimensions.get('window');

export type ProximityCardAction = 'like' | 'super_like' | 'pass';

interface ProximityMatchCardProps {
  match: ProximityMatch;
  onPress: () => void;
  onLike?: () => void;
  onSuperLike?: () => void;
  onPass?: () => void;
  interactionStatus?: string;
  isMatched?: boolean;
  submittingAction?: ProximityCardAction | null;
  disabled?: boolean;
}

export function ProximityMatchCard({
  match,
  onPress,
  onLike,
  onSuperLike,
  onPass,
  interactionStatus,
  isMatched = false,
  submittingAction = null,
  disabled = false,
}: ProximityMatchCardProps) {
  const roundedScore = Math.round(match.proximityScore?.score ?? 0);
  const totalEncounters = match.proximityScore?.totalEncounters ?? 0;
  const proximitySubScore = match.proximityScore?.proximityScore ?? 0;
  const lastEncounterDuration = match.proximityScore?.lastEncounterDuration ?? 0;
  const photoUri = Array.isArray(match.photos)
    ? match.photos.find((url): url is string => typeof url === 'string' && url.length > 0)
    : undefined;
  const publicName = getPublicDisplayName(match);
  const initial = publicName.charAt(0).toUpperCase();
  const displayName =
    typeof match.age === 'number' && match.age > 0
      ? `${publicName}, ${match.age}`
      : publicName;

  const hasActions = Boolean(onLike || onSuperLike || onPass);
  const actionsDisabled = disabled || submittingAction !== null;

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FF9800';
    return '#2196F3';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return 'High Match';
    if (score >= 60) return 'Good Match';
    return 'Potential Match';
  };

  const getMethodIcon = () => {
    if (match.isDemo) {
      return <Zap size={12} color="white" />;
    }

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
    if (match.isDemo) {
      return 'SAMPLE';
    }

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

  const getVisitFrequency = () => {
    if (totalEncounters >= 4) return 'Several';
    if (totalEncounters >= 2) return 'A few';
    return 'Once';
  };

  const getProximityBand = () => {
    if (proximitySubScore >= 75) return 'Close';
    if (proximitySubScore >= 45) return 'Nearby';
    return 'In the area';
  };

  const getDurationBand = () => {
    if (lastEncounterDuration >= 600) return 'Longer';
    if (lastEncounterDuration >= 180) return 'A few min';
    return 'Brief';
  };

  const scoreColor = getScoreColor(roundedScore);

  return (
    <TouchableOpacity
      style={[styles.card, hasActions && styles.cardWithActions]}
      activeOpacity={0.92}
      onPress={onPress}>
      <View style={styles.imageContainer}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Text style={styles.placeholderInitial}>{initial}</Text>
          </View>
        )}

        {/* Proximity Score Badge */}
        <View style={[styles.scoreBadge, { backgroundColor: scoreColor }]}>
          <Zap size={12} color="white" />
          <Text style={styles.scoreText}>{roundedScore}</Text>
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
        colors={['transparent', 'rgba(0,0,0,0.85)']}
        style={[styles.gradient, hasActions && styles.gradientWithActions]}
      />

      <View style={styles.content}>
        <Text style={styles.name}>{displayName}</Text>

        <View style={styles.locationRow}>
          <MapPin size={14} color="white" />
          <Text style={styles.location} numberOfLines={1}>
            Possible shared public-place activity
          </Text>
        </View>

        {match.proximityScore?.lastVenue && (
          <View style={styles.venueContainer}>
            <View style={styles.venueBadge}>
              <Text style={styles.venueCategory}>Public place</Text>
            </View>
          </View>
        )}

        {Boolean(match.matchReason) && (
          <View style={styles.matchReasonContainer}>
            <View style={styles.matchReasonBadge}>
              <Text style={styles.matchReasonText}>{match.matchReason}</Text>
            </View>
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{getVisitFrequency()}</Text>
            <Text style={styles.statLabel}>shared times</Text>
          </View>

          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{getProximityBand()}</Text>
            <Text style={styles.statLabel}>proximity</Text>
          </View>

          <View style={styles.statItem}>
            <View style={styles.statValueRow}>
              <Clock size={12} color="rgba(255,255,255,0.9)" />
              <Text style={styles.statNumber}>{getDurationBand()}</Text>
            </View>
            <Text style={styles.statLabel}>nearby</Text>
          </View>
        </View>

        <Text style={styles.disclosureText}>
          Exact place and encounter details stay hidden until you both choose to connect.
        </Text>

        <View style={styles.scoreContainer}>
          <Text style={[styles.scoreLabel, { color: scoreColor }]}>
            {getScoreLabel(roundedScore)}
          </Text>
        </View>

        {hasActions && (
          <View style={styles.actionSection}>
            {isMatched ? (
              <View style={styles.statusBanner}>
                <Heart size={15} color={colors.accent} fill={colors.accent} />
                <Text style={styles.statusBannerText}>Matched</Text>
              </View>
            ) : interactionStatus === 'like' || interactionStatus === 'super_like' ? (
              <View style={styles.statusBanner}>
                <Heart size={15} color={colors.accent} />
                <Text style={styles.statusBannerText}>
                  {interactionStatus === 'super_like'
                    ? 'Super-liked — waiting for them'
                    : 'Liked — waiting for them'}
                </Text>
              </View>
            ) : interactionStatus === 'pass' ? (
              <View style={styles.statusBanner}>
                <Text style={styles.statusBannerText}>Passed</Text>
              </View>
            ) : (
              <View style={styles.actionRow}>
                {onPass && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.passButton]}
                    disabled={actionsDisabled}
                    onPress={onPass}>
                    {submittingAction === 'pass' ? (
                      <ActivityIndicator size="small" color="#555" />
                    ) : (
                      <>
                        <X size={16} color="#555" />
                        <Text style={styles.passButtonText}>Pass</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {onSuperLike && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.superLikeButton]}
                    disabled={actionsDisabled}
                    onPress={onSuperLike}>
                    {submittingAction === 'super_like' ? (
                      <ActivityIndicator size="small" color="#1976d2" />
                    ) : (
                      <>
                        <Star size={16} color="#1976d2" />
                        <Text style={styles.superLikeButtonText}>Super</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {onLike && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.likeButton]}
                    disabled={actionsDisabled}
                    onPress={onLike}>
                    {submittingAction === 'like' ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <>
                        <Heart size={16} color="white" fill="white" />
                        <Text style={styles.likeButtonText}>Like</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}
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
  cardWithActions: {
    height: 495,
  },
  imageContainer: {
    flex: 1,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    backgroundColor: '#2d2d3a',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 95,
  },
  placeholderInitial: {
    fontSize: 72,
    fontFamily: 'Inter-Bold',
    color: 'rgba(255,255,255,0.6)',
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
  gradientWithActions: {
    height: '78%',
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
  disclosureText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 8,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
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
  actionSection: {
    marginTop: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    minHeight: 42,
  },
  passButton: {
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  passButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: '#444',
  },
  superLikeButton: {
    backgroundColor: '#e8f2fd',
  },
  superLikeButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: '#1976d2',
  },
  likeButton: {
    backgroundColor: colors.accent,
  },
  likeButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  statusBannerText: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
  },
});
