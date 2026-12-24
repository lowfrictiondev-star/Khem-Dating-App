import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Camera, CreditCard as Edit3, Star, CircleAlert as AlertCircle, RefreshCw } from 'lucide-react-native';
import { PhotoUploadModal } from './PhotoUploadModal';
import { profileService } from '@/services/ProfileService';
import { Database } from '@/types/database';

type ProfilePhoto = Database['public']['Tables']['profile_photos']['Row'];

interface PhotoManagerProps {
  profileId: string;
  photos: ProfilePhoto[];
  onPhotosUpdated: (photos: ProfilePhoto[]) => void;
  editable?: boolean;
}

export function PhotoManager({
  profileId,
  photos,
  onPhotosUpdated,
  editable = true,
}: PhotoManagerProps) {
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [currentPhotos, setCurrentPhotos] = useState<ProfilePhoto[]>(photos);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageLoadStates, setImageLoadStates] = useState<{ [key: number]: 'loading' | 'loaded' | 'error' }>({});
  const seenPhotoIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    console.log('📸 PhotoManager: Photos updated', {
      photosLength: photos.length,
      photoIds: photos.slice(0, 3).map(p => p.id)
    });
    setCurrentPhotos(photos);

    setImageLoadStates(prev => {
      const newLoadStates = { ...prev };
      photos.forEach(photo => {
        if (!seenPhotoIds.current.has(photo.id)) {
          newLoadStates[photo.id] = 'loading';
          seenPhotoIds.current.add(photo.id);
        }
      });
      return newLoadStates;
    });
  }, [photos]);

  const handlePhotosUpdated = (updatedPhotos: ProfilePhoto[]) => {
    console.log('📸 PhotoManager: Handling photos update', {
      updatedPhotosLength: updatedPhotos.length,
      photoIds: updatedPhotos.map(p => p.id)
    });
    setCurrentPhotos(updatedPhotos);
    onPhotosUpdated(updatedPhotos);
    setError(null);
  };

  const setPrimaryPhoto = async (photoIndex: number) => {
    if (photoIndex === 0) return;

    Alert.alert(
      'Set Primary Photo',
      'Make this your main profile photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Set as Primary',
          onPress: async () => {
            const reorderedPhotos = [...currentPhotos];
            const selectedPhoto = reorderedPhotos.splice(photoIndex, 1)[0];
            reorderedPhotos.unshift(selectedPhoto);

            const photoIds = reorderedPhotos.map(p => String(p.id));
            const { error } = await profileService.reorderPhotos(profileId, photoIds);

            if (error) {
              console.error('📸 PhotoManager: Failed to reorder photos', error);
              Alert.alert('Error', 'Failed to set primary photo');
            } else {
              const updatedPhotos = reorderedPhotos.map((p, idx) => ({
                ...p,
                photo_order: idx,
                is_primary: idx === 0
              }));
              handlePhotosUpdated(updatedPhotos);
            }
          },
        },
      ]
    );
  };

  const refreshPhotos = async () => {
    setLoading(true);
    setError(null);

    try {
      const { profile, error } = await profileService.getProfile(profileId);

      if (error) {
        setError('Failed to refresh photos');
        console.error('📸 PhotoManager: Failed to refresh photos', error);
      } else if (profile) {
        console.log('📸 PhotoManager: Refreshed photos', {
          count: profile.photos.length,
          photoIds: profile.photos.map(p => p.id)
        });
        seenPhotoIds.current.clear();
        handlePhotosUpdated(profile.photos);
      }
    } catch (error) {
      setError('Failed to refresh photos');
      console.error('📸 PhotoManager: Refresh error', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImageLoad = (photoId: number) => {
    setImageLoadStates(prev => ({
      ...prev,
      [photoId]: 'loaded'
    }));
  };

  const handleImageError = (photoId: number) => {
    console.error('📸 PhotoManager: Image failed to load for photo ID:', photoId);
    setImageLoadStates(prev => ({
      ...prev,
      [photoId]: 'error'
    }));
  };

  if (currentPhotos.length === 0 && editable) {
    return (
      <View style={styles.emptyContainer}>
        <Camera size={48} color="#ccc" />
        <Text style={styles.emptyTitle}>No photos yet</Text>
        <Text style={styles.emptySubtext}>
          Add photos to make your profile stand out
        </Text>
        
        {error && (
          <View style={styles.errorContainer}>
            <AlertCircle size={16} color="#F44336" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        
        <TouchableOpacity
          style={styles.addFirstPhotoButton}
          onPress={() => setShowUploadModal(true)}
          disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Text style={styles.addFirstPhotoText}>Add Your First Photo</Text>
          )}
        </TouchableOpacity>

        <PhotoUploadModal
          visible={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          profileId={profileId}
          currentPhotos={currentPhotos}
          onPhotosUpdated={handlePhotosUpdated}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Photos ({currentPhotos.length}/6)</Text>
        {editable && (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={refreshPhotos}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#FF4458" />
              ) : (
                <RefreshCw size={16} color="#FF4458" />
              )}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => setShowUploadModal(true)}>
              <Edit3 size={16} color="#FF4458" />
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <AlertCircle size={16} color="#F44336" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={refreshPhotos} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.photosContainer}>
        {currentPhotos.map((photo, index) => {
          const loadState = imageLoadStates[photo.id] || 'loading';
          const displayUrl = `${photo.photo_url}?cb=${photo.id}`;

          return (
            <TouchableOpacity
              key={photo.id}
              style={styles.photoWrapper}
              onPress={() => editable && setPrimaryPhoto(index)}
              disabled={!editable}>

              <View style={styles.imageContainer}>
                <Image
                  source={{
                    uri: displayUrl,
                    cache: 'reload'
                  }}
                  style={styles.photo}
                  onLoad={() => handleImageLoad(photo.id)}
                  onError={() => handleImageError(photo.id)}
                  resizeMode="cover"
                />

                {loadState === 'loading' && (
                  <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="small" color="#FF4458" />
                  </View>
                )}

                {loadState === 'error' && (
                  <View style={styles.errorOverlay}>
                    <Camera size={24} color="#999" />
                    <Text style={styles.imageErrorText}>Failed to load</Text>
                  </View>
                )}
              </View>

              {index === 0 && (
                <View style={styles.primaryBadge}>
                  <Star size={12} color="white" fill="white" />
                  <Text style={styles.primaryText}>Primary</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}

        {editable && currentPhotos.length < 6 && (
          <TouchableOpacity
            style={styles.addPhotoButton}
            onPress={() => setShowUploadModal(true)}>
            <Camera size={24} color="#FF4458" />
            <Text style={styles.addPhotoText}>Add Photo</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {editable && (
        <PhotoUploadModal
          visible={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          profileId={profileId}
          currentPhotos={currentPhotos}
          onPhotosUpdated={handlePhotosUpdated}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  refreshButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FF4458',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffebee',
    padding: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 8,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#F44336',
    marginLeft: 8,
    flex: 1,
  },
  retryButton: {
    backgroundColor: '#F44336',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
  },
  photosContainer: {
    paddingHorizontal: 20,
    gap: 12,
  },
  photoWrapper: {
    position: 'relative',
  },
  imageContainer: {
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#f0f0f0',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageErrorText: {
    marginTop: 4,
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: '#999',
    textAlign: 'center',
  },
  primaryBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF4458',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  primaryText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  addPhotoButton: {
    width: 120,
    height: 160,
    borderWidth: 2,
    borderColor: '#FF4458',
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef7f7',
  },
  addPhotoText: {
    color: '#FF4458',
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    marginTop: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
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
    marginBottom: 24,
    lineHeight: 22,
  },
  addFirstPhotoButton: {
    backgroundColor: '#FF4458',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    minWidth: 120,
    alignItems: 'center',
  },
  addFirstPhotoText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-Bold',
  },
});