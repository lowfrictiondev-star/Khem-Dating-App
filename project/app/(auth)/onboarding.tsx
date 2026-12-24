import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Camera, Heart, Zap, ArrowRight } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { colors } from '@/theme/colors';

const INTERESTS = [
  'Travel', 'Photography', 'Coffee', 'Hiking', 'Yoga', 'Cooking',
  'Art', 'Music', 'Dancing', 'Reading', 'Fitness', 'Gaming',
  'Movies', 'Wine', 'Dogs', 'Cats', 'Technology', 'Design',
  'Fashion', 'Food', 'Sports', 'Nature', 'Beach', 'Mountains',
  'Theater', 'Comedy', 'Volunteering', 'Meditation', 'Cycling'
];

export default function OnboardingScreen() {
  const [currentStep, setCurrentStep] = useState(0);
  const [bio, setBio] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const { user, updateProfile } = useAuth();

  const steps = [
    {
      title: 'Write your bio',
      subtitle: 'Tell potential matches about your personality',
      component: 'bio',
    },
    {
      title: 'What are you into?',
      subtitle: 'Select interests to improve your match quality',
      component: 'interests',
    },
    {
      title: 'Add your photos',
      subtitle: 'Upload photos to complete your profile',
      component: 'photos',
    },
  ];

  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev => {
      if (prev.includes(interest)) {
        return prev.filter(i => i !== interest);
      } else if (prev.length < 8) {
        return [...prev, interest];
      } else {
        Alert.alert('Limit Reached', 'You can select up to 8 interests');
        return prev;
      }
    });
  };

  const handleNext = async () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      await completeOnboarding();
    }
  };

  const handleSkip = async () => {
    if (currentStep === steps.length - 1) {
      await completeOnboarding();
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const completeOnboarding = async () => {
    setLoading(true);
    
    const profileData = {
      bio: bio || '',
      interests: selectedInterests,
    };

    const { error } = await updateProfile(profileData);

    if (error) {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } else {
      router.replace('/(tabs)');
    }

    setLoading(false);
  };

  const canProceed = () => {
    switch (currentStep) {
      case 0:
        return bio.trim().length > 0;
      case 1:
        return selectedInterests.length > 0;
      case 2:
        return true; // Photos are optional
      default:
        return false;
    }
  };

  const renderBioStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.bioContainer}>
        <TextInput
          style={styles.bioInput}
          placeholder="Tell potential matches about yourself, your hobbies, what you're looking for..."
          placeholderTextColor="#999"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={500}
          textAlignVertical="top"
        />
        <Text style={styles.characterCount}>{bio.length}/500</Text>
      </View>
    </View>
  );

  const renderInterestsStep = () => (
    <View style={styles.stepContent}>
      <Text style={styles.interestsHint}>
        Select up to 8 interests that represent you
      </Text>
      <View style={styles.interestsGrid}>
        {INTERESTS.map((interest) => (
          <TouchableOpacity
            key={interest}
            style={[
              styles.interestTag,
              selectedInterests.includes(interest) && styles.interestTagSelected,
            ]}
            onPress={() => toggleInterest(interest)}>
            <Text
              style={[
                styles.interestText,
                selectedInterests.includes(interest) && styles.interestTextSelected,
              ]}>
              {interest}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.selectedCount}>
        {selectedInterests.length}/8 selected
      </Text>
    </View>
  );

  const renderPhotosStep = () => (
    <View style={styles.stepContent}>
      <View style={styles.photosContainer}>
        <View style={styles.photoPlaceholder}>
          <Camera size={48} color="#ccc" />
          <Text style={styles.photoPlaceholderText}>Add your first photo</Text>
          <Text style={styles.photoPlaceholderSubtext}>
            You can add photos later in your profile
          </Text>
        </View>
        
        <View style={styles.photoTips}>
          <Text style={styles.photoTipsTitle}>Photo Tips:</Text>
          <Text style={styles.photoTip}>• Use clear, recent photos</Text>
          <Text style={styles.photoTip}>• Show your face in the first photo</Text>
          <Text style={styles.photoTip}>• Include photos that show your interests</Text>
          <Text style={styles.photoTip}>• Smile and be yourself!</Text>
        </View>
      </View>
    </View>
  );

  const renderStepContent = () => {
    switch (steps[currentStep].component) {
      case 'bio':
        return renderBioStep();
      case 'interests':
        return renderInterestsStep();
      case 'photos':
        return renderPhotosStep();
      default:
        return null;
    }
  };

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.progressContainer}>
            {steps.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.progressDot,
                  index <= currentStep && styles.progressDotActive,
                ]}
              />
            ))}
          </View>
          <Text style={styles.stepCounter}>
            {currentStep + 1} of {steps.length}
          </Text>
        </View>

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{steps[currentStep].title}</Text>
            <Text style={styles.subtitle}>{steps[currentStep].subtitle}</Text>
          </View>

          {renderStepContent()}
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.skipButton}
            onPress={handleSkip}>
            <Text style={styles.skipButtonText}>
              {currentStep === steps.length - 1 ? 'Skip for now' : 'Skip'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.nextButton,
              (!canProceed() || loading) && styles.buttonDisabled,
            ]}
            onPress={handleNext}
            disabled={!canProceed() || loading}>
            <Text style={styles.nextButtonText}>
              {loading ? 'Finishing...' : currentStep === steps.length - 1 ? 'Complete' : 'Next'}
            </Text>
            {!loading && <ArrowRight size={20} color="white" />}
          </TouchableOpacity>
        </View>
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
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  progressDotActive: {
    backgroundColor: 'white',
  },
  stepCounter: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: 'rgba(255,255,255,0.8)',
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  titleContainer: {
    padding: 30,
    paddingBottom: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  stepContent: {
    paddingHorizontal: 30,
    paddingBottom: 30,
  },
  bioContainer: {
    
  },
  bioInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 20,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#333',
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  characterCount: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
    textAlign: 'right',
    marginTop: 8,
  },
  interestsHint: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  interestsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  interestTag: {
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  interestTagSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  interestText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  interestTextSelected: {
    color: 'white',
  },
  selectedCount: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#999',
    textAlign: 'center',
  },
  photosContainer: {
    alignItems: 'center',
  },
  photoPlaceholder: {
    width: 200,
    height: 200,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
  },
  photoPlaceholderText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#666',
    marginTop: 12,
  },
  photoPlaceholderSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#999',
    textAlign: 'center',
    marginTop: 4,
  },
  photoTips: {
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 20,
    width: '100%',
  },
  photoTipsTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 12,
  },
  photoTip: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 6,
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingVertical: 20,
    backgroundColor: 'white',
  },
  skipButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  skipButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#999',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: 25,
    paddingVertical: 16,
    paddingHorizontal: 24,
    gap: 8,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  nextButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
});