import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  GestureResponderEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, X, MapPin, Briefcase, Star, Shield } from 'lucide-react-native';
import { User, getPublicDisplayName } from '@/types/User';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface SwipeCardProps {
  user: User;
  onLike: () => void;
  onPass: () => void;
  onSuperLike: () => void;
  style?: any;
  disabled?: boolean;
}

export function SwipeCard({
  user,
  onLike,
  onPass,
  onSuperLike,
  style,
  disabled = false,
}: SwipeCardProps) {
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [cardWidth, setCardWidth] = useState(screenWidth - 40);

  const photos = Array.isArray(user.photos)
    ? user.photos.filter((url): url is string => typeof url === 'string' && url.length > 0)
    : [];

  useEffect(() => {
    setCurrentPhotoIndex(0);
  }, [user.id]);

  const safePhotoIndex = Math.min(currentPhotoIndex, Math.max(0, photos.length - 1));
  const currentPhotoUri = photos[safePhotoIndex];
  const publicName = getPublicDisplayName(user);
  const initial = publicName.charAt(0).toUpperCase();

  const displayName =
    typeof user.age === 'number' && user.age > 0
      ? `${publicName}, ${user.age}`
      : publicName;

  const locationParts: string[] = [];
  if (typeof user.location === 'string' && user.location.trim().length > 0) {
    locationParts.push(user.location.trim());
  }
  if (typeof user.distance === 'number' && Number.isFinite(user.distance)) {
    locationParts.push(
      user.distance < 1
        ? 'less than 1 km away'
        : `${Math.round(user.distance)}km away`
    );
  }
  const locationText = locationParts.join(' • ');

  const occupation = typeof user.occupation === 'string' ? user.occupation.trim() : '';
  const bio = typeof user.bio === 'string' ? user.bio.trim() : '';
  const interests = Array.isArray(user.interests)
    ? user.interests.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0
      )
    : [];

  const nextPhoto = () => {
    setCurrentPhotoIndex(prev => Math.min(photos.length - 1, prev + 1));
  };

  const prevPhoto = () => {
    setCurrentPhotoIndex(prev => Math.max(0, prev - 1));
  };

  const handlePhotoPress = (event: GestureResponderEvent) => {
    if (photos.length <= 1) return;
    if (event.nativeEvent.locationX < cardWidth * 0.35) {
      prevPhoto();
    } else {
      nextPhoto();
    }
  };

  return (
    <View style={[styles.card, style]}>
      <TouchableOpacity
        style={styles.photoContainer}
        onLayout={event => setCardWidth(event.nativeEvent.layout.width)}
        onPress={handlePhotoPress}
        activeOpacity={1}>
        {currentPhotoUri ? (
          <Image source={{ uri: currentPhotoUri }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Text style={styles.placeholderInitial}>{initial}</Text>
          </View>
        )}

        {/* Photo indicators */}
        {photos.length > 1 && (
          <View style={styles.photoIndicators}>
            {photos.map((uri, index) => (
              <View
                key={`${uri}-${index}`}
                style={[
                  styles.indicator,
                  index === safePhotoIndex
                    ? styles.activeIndicator
                    : styles.inactiveIndicator,
                ]}
              />
            ))}
          </View>
        )}

        {/* Verification badge */}
        {user.verified && (
          <View
            style={[
              styles.verifiedBadge,
              photos.length > 1 && styles.verifiedBadgeOffset,
            ]}>
            <Shield size={16} color="white" />
          </View>
        )}
      </TouchableOpacity>

      <LinearGradient
        pointerEvents="none"
        colors={['transparent', 'rgba(0,0,0,0.85)']}
        style={styles.gradient}
      />

      <ScrollView
        style={styles.content}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}>
        <View style={styles.userInfo}>
          <Text style={styles.name}>{displayName}</Text>

          {locationText.length > 0 && (
            <View style={styles.locationRow}>
              <MapPin size={16} color="#FF4458" />
              <Text style={styles.location} numberOfLines={1}>
                {locationText}
              </Text>
            </View>
          )}

          {occupation.length > 0 && (
            <View style={styles.occupationRow}>
              <Briefcase size={16} color="#FF4458" />
              <Text style={styles.occupation} numberOfLines={1}>
                {occupation}
              </Text>
            </View>
          )}

          {bio.length > 0 && <Text style={styles.bio}>{bio}</Text>}

          {interests.length > 0 && (
            <View style={styles.interestsContainer}>
              {interests.map((interest, index) => (
                <View key={`${interest}-${index}`} style={styles.interestTag}>
                  <Text style={styles.interestText}>{interest}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[styles.passButton, disabled && styles.buttonDisabled]}
          disabled={disabled}
          onPress={onPass}>
          <X size={28} color="#666" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.superLikeButton, disabled && styles.buttonDisabled]}
          disabled={disabled}
          onPress={onSuperLike}>
          <Star size={24} color="#00BFFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.likeButton, disabled && styles.buttonDisabled]}
          disabled={disabled}
          onPress={onLike}>
          <Heart size={28} color="white" fill="white" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: screenWidth - 40,
    height: screenHeight * 0.75,
    backgroundColor: 'white',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  photoContainer: {
    flex: 1,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  imagePlaceholder: {
    backgroundColor: '#2d2d3a',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: screenHeight * 0.16,
  },
  placeholderInitial: {
    fontSize: 84,
    fontFamily: 'Inter-Bold',
    color: 'rgba(255,255,255,0.6)',
  },
  photoIndicators: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 4,
  },
  indicator: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  activeIndicator: {
    backgroundColor: 'white',
  },
  inactiveIndicator: {
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  verifiedBadge: {
    position: 'absolute',
    top: 20,
    right: 20,
    backgroundColor: '#FF4458',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBadgeOffset: {
    top: 34,
  },
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
  },
  content: {
    position: 'absolute',
    bottom: 88,
    left: 0,
    right: 0,
    maxHeight: 200,
    paddingHorizontal: 20,
  },
  userInfo: {
    paddingBottom: 10,
  },
  name: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  location: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: 'white',
    marginLeft: 6,
    flex: 1,
  },
  occupationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  occupation: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: 'white',
    marginLeft: 6,
    flex: 1,
  },
  bio: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'white',
    lineHeight: 22,
    marginBottom: 16,
  },
  interestsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestTag: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  interestText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  actionButtons: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  passButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  superLikeButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  likeButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FF4458',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
});
