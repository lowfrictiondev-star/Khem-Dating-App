import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Alert,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Image as ImageIcon, X, Trash2, CircleCheck as CheckCircle, RefreshCw, Star } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { profileService } from '@/services/ProfileService';
import { Database } from '@/types/database';
import { ProfilePhotoImage } from './ProfilePhotoImage';

type ProfilePhoto = Database['public']['Tables']['profile_photos']['Row'];

interface PhotoUploadModalProps {
  visible: boolean;
  onClose: () => void;
  profileId: string;
  currentPhotos: ProfilePhoto[];
  onPhotosUpdated: (photos: ProfilePhoto[]) => void;
}

export function PhotoUploadModal({
  visible,
  onClose,
  profileId,
  currentPhotos,
  onPhotosUpdated,
}: PhotoUploadModalProps) {
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [photos, setPhotos] = useState<ProfilePhoto[]>(currentPhotos);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  React.useEffect(() => {
    setPhotos(currentPhotos);
  }, [currentPhotos]);

  const requestPermissions = async () => {
    if (Platform.OS !== 'web') {
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: libraryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (cameraStatus !== 'granted' || libraryStatus !== 'granted') {
        Alert.alert(
          'Permissions Required',
          'Camera and photo library permissions are required to upload photos.'
        );
        return false;
      }
    }
    return true;
  };

  const pickImageFromCamera = async (replacingPhoto?: ProfilePhoto) => {
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadPhoto(result.assets[0], replacingPhoto);
      }
    } catch (error) {
      console.error('📸 PhotoUploadModal: Camera error:', error);
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const pickImageFromLibrary = async (replacingPhoto?: ProfilePhoto) => {
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadPhoto(result.assets[0], replacingPhoto);
      }
    } catch (error) {
      console.error('📸 PhotoUploadModal: Library error:', error);
      Alert.alert('Error', 'Failed to select photo');
    }
  };

  const uploadPhoto = async (
    asset: ImagePicker.ImagePickerAsset,
    replacingPhoto?: ProfilePhoto
  ) => {
    if (!replacingPhoto && photos.length >= 6) {
      Alert.alert('Limit Reached', 'You can upload up to 6 photos');
      return;
    }

    let completed = false;
    setUploading(true);
    setUploadProgress(replacingPhoto ? 'Replacing photo...' : 'Preparing image...');

    try {
      console.log('📸 PhotoUploadModal: Starting native-safe upload process', {
        assetUri: asset.uri,
        assetType: asset.type,
        assetMimeType: asset.mimeType,
        assetSize: asset.fileSize,
        currentPhotosCount: photos.length,
        platform: Platform.OS
      });

      const mimeType = asset.mimeType || asset.type || 'image/jpeg';

      console.log('📸 PhotoUploadModal: Passing URI directly to service', {
        uri: asset.uri,
        mimeType,
        fileSize: asset.fileSize
      });

      setUploadProgress(replacingPhoto ? 'Uploading replacement...' : 'Uploading to server...');

      if (replacingPhoto) {
        const { photos: updatedPhotos, error } = await profileService.replacePhoto(
          profileId,
          replacingPhoto.id,
          asset.uri,
          mimeType
        );

        if (updatedPhotos) {
          setPhotos(updatedPhotos);
          onPhotosUpdated(updatedPhotos);
        }

        if (error) {
          console.error('📸 PhotoUploadModal: Replacement failed', error);
          Alert.alert('Replacement Incomplete', error.message);
        } else if (updatedPhotos) {
          completed = true;
          setUploadProgress('Replacement complete!');
        }
      } else {
        const { photo, error } = await profileService.uploadPhoto(
          profileId,
          asset.uri,
          mimeType,
          photos.length
        );

        if (error) {
          console.error('📸 PhotoUploadModal: Upload failed', error);
          Alert.alert('Upload Failed', error.message);
        } else if (photo) {
          console.log('📸 PhotoUploadModal: Upload successful', {
            photoId: photo.id,
            cleanUrl: photo.photo_url,
            filePath: photo.file_path
          });
          setUploadProgress('Upload complete!');

          const updatedPhotos = [...photos, photo].sort(
            (a, b) =>
              Number(b.is_primary) - Number(a.is_primary) ||
              a.photo_order - b.photo_order ||
              a.id - b.id
          );
          setPhotos(updatedPhotos);
          onPhotosUpdated(updatedPhotos);
          completed = true;
        }
      }

      if (completed) {
        setTimeout(() => setUploadProgress(null), 1200);
      }
    } catch (error) {
      console.error('📸 PhotoUploadModal: Upload error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      Alert.alert('Upload Failed', `Failed to upload photo: ${errorMessage}`);
    } finally {
      setUploading(false);
      if (!completed) {
        setUploadProgress(null);
      }
    }
  };

  const deletePhoto = async (photo: ProfilePhoto) => {
    Alert.alert(
      'Delete Photo',
      'Are you sure you want to delete this photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(photo.id);

            try {
              console.log('📸 PhotoUploadModal: Deleting photo', {
                photoId: photo.id,
                filePath: photo.file_path
              });

              const { photos: updatedPhotos, error } = await profileService.deletePhoto(String(photo.id));

              if (updatedPhotos) {
                setPhotos(updatedPhotos);
                onPhotosUpdated(updatedPhotos);
              }

              if (error) {
                console.error('📸 PhotoUploadModal: Backend delete failed', error);
                Alert.alert('Delete Incomplete', error.message);
                return;
              }

              console.log('📸 PhotoUploadModal: Photo deleted from backend');
              if (!updatedPhotos) {
                Alert.alert('Delete Incomplete', 'Photo was deleted, but the updated photo list could not be loaded.');
              }
              if (updatedPhotos) {
                console.log('📸 PhotoUploadModal: Photo deleted successfully', {
                  remainingPhotos: updatedPhotos.length
                });
              }
            } catch (error) {
              console.error('📸 PhotoUploadModal: Delete error:', error);
              Alert.alert('Error', 'Failed to delete photo');
            } finally {
              setDeleting(null);
            }
          },
        },
      ]
    );
  };

  const setPrimaryPhoto = (photo: ProfilePhoto) => {
    if (photo.is_primary) return;

    Alert.alert(
      'Set Primary Photo',
      'Make this your main profile photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Set as Primary',
          onPress: async () => {
            const orderedPhotos = [...photos];
            const selectedIndex = orderedPhotos.findIndex(item => item.id === photo.id);
            if (selectedIndex < 0) return;
            orderedPhotos.splice(selectedIndex, 1);
            orderedPhotos.unshift(photo);

            const { photos: updatedPhotos, error } = await profileService.reorderPhotos(
              profileId,
              orderedPhotos.map(item => String(item.id))
            );
            if (error || !updatedPhotos) {
              Alert.alert('Error', error?.message || 'Failed to set primary photo.');
              return;
            }

            setPhotos(updatedPhotos);
            onPhotosUpdated(updatedPhotos);
          },
        },
      ]
    );
  };

  const showImagePickerOptions = (replacingPhoto?: ProfilePhoto) => {
    Alert.alert(
      replacingPhoto ? 'Replace Photo' : 'Add Photo',
      replacingPhoto ? 'Choose a replacement photo' : 'Choose how you want to add a photo',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Take Photo', onPress: () => pickImageFromCamera(replacingPhoto) },
        { text: 'Choose from Library', onPress: () => pickImageFromLibrary(replacingPhoto) },
      ]
    );
  };

  const handleClose = () => {
    if (!uploading) {
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Manage Photos</Text>
          <TouchableOpacity 
            onPress={handleClose} 
            style={styles.closeButton}
            disabled={uploading}>
            <X size={24} color={uploading ? "#ccc" : "#333"} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.subtitle}>
            Add up to 6 photos to showcase your personality
          </Text>

          {/* Upload Progress */}
          {uploadProgress && (
            <View style={styles.progressContainer}>
              <View style={styles.progressContent}>
                {uploadProgress.includes('complete') ? (
                  <CheckCircle size={20} color="#4CAF50" />
                ) : (
                  <ActivityIndicator size="small" color="#FF4458" />
                )}
                <Text style={styles.progressText}>{uploadProgress}</Text>
              </View>
            </View>
          )}

          <View style={styles.photosGrid}>
            {photos.map((photo, index) => {
              const isDeleting = deleting === photo.id;

              return (
                <View key={photo.id} style={styles.photoContainer}>
                  <View style={styles.imageWrapper}>
                    <ProfilePhotoImage
                      photoId={photo.id}
                      photoUrl={photo.photo_url}
                      style={styles.photo}
                      resizeMode="cover"
                      loadingOverlay={
                        <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color="#FF4458" />
                        <Text style={styles.loadingText}>Loading...</Text>
                        </View>
                      }
                      errorOverlay={
                        <View style={styles.errorOverlay}>
                        <ImageIcon size={32} color="#999" />
                        <Text style={styles.errorText}>Failed to load</Text>
                        </View>
                      }
                    />

                    {isDeleting && (
                      <View style={styles.deletingOverlay}>
                        <ActivityIndicator size="large" color="white" />
                        <Text style={styles.deletingText}>Deleting...</Text>
                      </View>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.deleteButton, isDeleting && styles.deleteButtonDisabled]}
                    onPress={() => deletePhoto(photo)}
                    disabled={uploading || isDeleting}>
                    <Trash2 size={16} color="white" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.replaceButton}
                    onPress={() => showImagePickerOptions(photo)}
                    disabled={uploading || isDeleting}
                    accessibilityLabel="Replace photo">
                    <RefreshCw size={15} color="white" />
                  </TouchableOpacity>

                  {!photo.is_primary && (
                    <TouchableOpacity
                      style={styles.setPrimaryButton}
                      onPress={() => setPrimaryPhoto(photo)}
                      disabled={uploading || isDeleting}
                      accessibilityLabel="Set as primary photo">
                      <Star size={14} color="white" />
                      <Text style={styles.setPrimaryText}>Make primary</Text>
                    </TouchableOpacity>
                  )}

                  {index === 0 && (
                    <View style={styles.primaryBadge}>
                      <Text style={styles.primaryText}>Primary</Text>
                    </View>
                  )}
                </View>
              );
            })}

            {photos.length < 6 && (
              <TouchableOpacity
                style={[styles.addPhotoButton, uploading && styles.addPhotoButtonDisabled]}
                onPress={() => showImagePickerOptions()}
                disabled={uploading}>
                {uploading ? (
                  <ActivityIndicator size="large" color="#FF4458" />
                ) : (
                  <>
                    <Camera size={32} color="#FF4458" />
                    <Text style={styles.addPhotoText}>Add Photo</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.tipsContainer}>
            <Text style={styles.tipsTitle}>Photo Tips:</Text>
            <Text style={styles.tip}>• Use clear, recent photos of yourself</Text>
            <Text style={styles.tip}>• Show your face in the first photo</Text>
            <Text style={styles.tip}>• Include photos that show your interests</Text>
            <Text style={styles.tip}>• Smile and be authentic!</Text>
            <Text style={styles.tip}>• Avoid group photos as your main photo</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  title: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
    marginVertical: 20,
    lineHeight: 22,
  },
  progressContainer: {
    backgroundColor: '#f0f8ff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e3f2fd',
  },
  progressContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  progressText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#1976d2',
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 30,
  },
  photoContainer: {
    position: 'relative',
    width: '47%',
    aspectRatio: 3 / 4,
  },
  imageWrapper: {
    width: '100%',
    height: '100%',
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
  loadingText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#666',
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
  errorText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#999',
    textAlign: 'center',
  },
  deletingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deletingText: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: 'white',
  },
  deleteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonDisabled: {
    opacity: 0.5,
  },
  replaceButton: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setPrimaryButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  setPrimaryText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Inter-SemiBold',
  },
  primaryBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: '#FF4458',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  primaryText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  addPhotoButton: {
    width: '47%',
    aspectRatio: 3 / 4,
    borderWidth: 2,
    borderColor: '#FF4458',
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef7f7',
  },
  addPhotoButtonDisabled: {
    borderColor: '#ccc',
    backgroundColor: '#f5f5f5',
  },
  addPhotoText: {
    color: '#FF4458',
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    marginTop: 8,
  },
  tipsContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  tipsTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 12,
  },
  tip: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 6,
    lineHeight: 20,
  },
});