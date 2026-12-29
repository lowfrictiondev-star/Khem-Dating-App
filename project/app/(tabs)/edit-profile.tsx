import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Save } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { profileService } from '@/services/ProfileService';
import { supabase } from '@/lib/supabase';
import { getFullName } from '@/types/User';
import { colors } from '@/theme/colors';

const USERNAME_REGEX = /^[a-z0-9_.]{3,20}$/;

export default function EditProfileScreen() {
  const { user, updateProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [originalUsername, setOriginalUsername] = useState('');
  const [formData, setFormData] = useState({
    username: '',
    name: '',
    age: '',
    bio: '',
    location_name: '',
    occupation: '',
    interests: [] as string[],
  });
  const [interestsText, setInterestsText] = useState('');

  const loadProfile = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { profile, error } = await profileService.getProfile(user.id);
      if (error) {
        console.error('Failed to load profile:', error);
        Alert.alert('Error', 'Failed to load profile');
        return;
      }

      if (profile) {
        const safeUsername =
          typeof profile.username === 'string' && !profile.username.includes('@')
            ? profile.username.trim().toLowerCase()
            : '';

        setOriginalUsername(safeUsername);
        setFormData({
          username: safeUsername,
          name: getFullName(profile) || '',
          age: profile.age?.toString() || '',
          bio: profile.bio || '',
          location_name: profile.location_name || '',
          occupation: profile.occupation || '',
          interests: profile.interests || [],
        });
        setInterestsText((profile.interests || []).join(', '));
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async () => {
    if (!user?.id) return;

    const normalizedUsername = formData.username.trim().toLowerCase();
    const trimmedName = formData.name.trim();
    const trimmedAge = formData.age.trim();

    if (!normalizedUsername) {
      Alert.alert('Error', 'Please enter a username');
      return;
    }

    if (!USERNAME_REGEX.test(normalizedUsername)) {
      Alert.alert(
        'Error',
        'Username must be 3-20 characters using only letters, numbers, underscores, or periods'
      );
      return;
    }

    if (!trimmedName) {
      Alert.alert('Error', 'Please enter your name');
      return;
    }

    if (trimmedName.includes('@')) {
      Alert.alert('Error', 'Please enter your name, not an email address');
      return;
    }

    if (!/^\d+$/.test(trimmedAge)) {
      Alert.alert('Error', 'Please enter a valid age (18-100)');
      return;
    }

    const age = parseInt(trimmedAge, 10);
    if (isNaN(age) || age < 18 || age > 100) {
      Alert.alert('Error', 'Please enter a valid age (18-100)');
      return;
    }

    setSaving(true);

    try {
      // Only check availability when changing to a different handle
      if (supabase && normalizedUsername !== originalUsername) {
        const { data: isAvailable, error: availabilityError } =
          await supabase.rpc('is_username_available', {
            p_username: normalizedUsername,
          });

        if (availabilityError) {
          console.warn(
            'EditProfile: Username availability check failed, falling back to DB constraint:',
            availabilityError.message
          );
        } else if (isAvailable === false) {
          Alert.alert(
            'Username Taken',
            'That username is already taken. Please choose another.'
          );
          return;
        }
      }

      const interests = interestsText
        .split(',')
        .map(i => i.trim())
        .filter(i => i.length > 0);

      const { error: ensureError } = await profileService.ensureProfile(user.id);
      if (ensureError) {
        Alert.alert(
          'Error',
          ensureError.message || 'Failed to update profile. Please try again.'
        );
        return;
      }

      const { error: updateError } = await updateProfile({
        username: normalizedUsername,
        name: trimmedName,
        age,
        bio: formData.bio.trim(),
        location_name: formData.location_name.trim(),
        occupation: formData.occupation.trim(),
        interests,
        updated_at: new Date().toISOString(),
      });

      if (updateError) {
        Alert.alert(
          'Error',
          updateError.message || 'Failed to update profile. Please try again.'
        );
        return;
      }

      setOriginalUsername(normalizedUsername);

      Alert.alert('Success', 'Profile updated successfully', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <LinearGradient colors={colors.gradient.hero} style={styles.container}>
        <SafeAreaView style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="white" />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradient.hero} style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}>
            <ArrowLeft size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.section}>
            <Text style={styles.label}>Username *</Text>
            <Text style={styles.hint}>
              Shown on Discover, Matches, and Chat (3-20 chars: letters,
              numbers, _ or .)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Your username"
              placeholderTextColor="#999"
              value={formData.username}
              onChangeText={value => updateFormData('username', value)}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor="#999"
              value={formData.name}
              onChangeText={value => updateFormData('name', value)}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Age *</Text>
            <TextInput
              style={styles.input}
              placeholder="Your age"
              placeholderTextColor="#999"
              value={formData.age}
              onChangeText={value => updateFormData('age', value)}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Tell us about yourself..."
              placeholderTextColor="#999"
              value={formData.bio}
              onChangeText={value => updateFormData('bio', value)}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Location</Text>
            <TextInput
              style={styles.input}
              placeholder="City, State"
              placeholderTextColor="#999"
              value={formData.location_name}
              onChangeText={value => updateFormData('location_name', value)}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Occupation</Text>
            <TextInput
              style={styles.input}
              placeholder="Your job title"
              placeholderTextColor="#999"
              value={formData.occupation}
              onChangeText={value => updateFormData('occupation', value)}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Interests</Text>
            <Text style={styles.hint}>
              Separate with commas (e.g., Hiking, Coffee, Photography)
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Your interests"
              placeholderTextColor="#999"
              value={interestsText}
              onChangeText={setInterestsText}
            />
          </View>

          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}>
            <Save size={20} color="white" />
            <Text style={styles.saveButtonText}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'white',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 8,
  },
  hint: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#333',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    marginTop: 10,
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.5,
    backgroundColor: '#999',
  },
  saveButtonText: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
});
