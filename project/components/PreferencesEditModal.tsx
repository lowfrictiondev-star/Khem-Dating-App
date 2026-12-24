import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Settings } from 'lucide-react-native';
import { DatingPreferencesForm } from './DatingPreferencesForm';
import { datingPreferencesService } from '@/services/DatingPreferencesService';
import { DatingPreferences } from '@/types/DatingPreferences';

interface PreferencesEditModalProps {
  visible: boolean;
  onClose: () => void;
  profileId: string;
  onPreferencesUpdated: () => void;
}

export function PreferencesEditModal({
  visible,
  onClose,
  profileId,
  onPreferencesUpdated,
}: PreferencesEditModalProps) {
  const [loading, setLoading] = useState(true);
  const [currentPreferences, setCurrentPreferences] = useState<DatingPreferences | null>(null);
  const [currentPersonalInfo, setCurrentPersonalInfo] = useState<any>(null);

  useEffect(() => {
    if (visible && profileId) {
      loadCurrentData();
    }
  }, [visible, profileId]);

  const loadCurrentData = async () => {
    setLoading(true);
    
    try {
      // Load current preferences
      const { preferences, error: prefsError } = await datingPreferencesService.getDatingPreferences(profileId);
      if (prefsError) {
        console.error('Failed to load preferences:', prefsError);
      } else {
        setCurrentPreferences(preferences);
      }

      // Load current profile info (would need to implement this in ProfileService)
      // For now, we'll use mock data
      setCurrentPersonalInfo({
        relationshipStatus: 'single',
        gender: 'man',
        pronouns: 'he/him',
        heightCm: 175,
        bodyType: 'average',
        hasKids: 'no',
        smoking: 'never',
        drinking: 'socially',
        religion: 'prefer_not_to_say',
      });
    } catch (error) {
      console.error('Failed to load current data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePreferencesUpdate = async (personalInfo: any, preferences: Partial<DatingPreferences>) => {
    try {
      const { error: prefsError } = await datingPreferencesService.updateDatingPreferences(profileId, preferences);

      if (prefsError) {
        const message = prefsError.message || 'Failed to update preferences. Please try again.';
        Alert.alert('Error', message);
        return;
      }

      onPreferencesUpdated();
      onClose();
      Alert.alert('Success', 'Your preferences have been updated!');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update preferences. Please try again.';
      Alert.alert('Error', message);
    }
  };

  if (loading) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
        <SafeAreaView style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading preferences...</Text>
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <DatingPreferencesForm
        onComplete={handlePreferencesUpdate}
        onBack={onClose}
        initialPersonalInfo={currentPersonalInfo}
        initialPreferences={currentPreferences || undefined}
        isEditing={true}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
});