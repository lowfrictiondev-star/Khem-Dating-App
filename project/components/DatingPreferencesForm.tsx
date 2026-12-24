import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Heart,
  Users,
  Ruler,
  Baby,
  Cigarette,
  Wine,
  Church,
  ArrowRight,
  ArrowLeft,
  User,
  MessageSquare
} from 'lucide-react-native';
import {
  DatingPreferences,
  Gender,
  Pronouns,
  RelationshipStatus,
  BodyType,
  KidsStatus,
  SmokingStatus,
  DrinkingStatus,
  Religion,
  GENDER_OPTIONS,
  PRONOUN_OPTIONS,
  RELATIONSHIP_STATUS_OPTIONS,
  BODY_TYPE_OPTIONS,
  KIDS_STATUS_OPTIONS,
  SMOKING_OPTIONS,
  DRINKING_OPTIONS,
  RELIGION_OPTIONS,
} from '@/types/DatingPreferences';
import { colors } from '@/theme/colors';

interface PersonalInfo {
  relationshipStatus: RelationshipStatus;
  gender: Gender;
  pronouns: Pronouns;
  heightCm: number;
  bodyType: BodyType;
  hasKids: KidsStatus;
  smoking: SmokingStatus;
  drinking: DrinkingStatus;
  religion: Religion;
}

interface DatingPreferencesFormProps {
  onComplete: (personalInfo: PersonalInfo, preferences: Partial<DatingPreferences>) => void;
  onBack?: () => void;
  initialPersonalInfo?: Partial<PersonalInfo>;
  initialPreferences?: Partial<DatingPreferences>;
  isEditing?: boolean;
}

export function DatingPreferencesForm({
  onComplete,
  onBack,
  initialPersonalInfo = {},
  initialPreferences = {},
  isEditing = false,
}: DatingPreferencesFormProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    relationshipStatus: initialPersonalInfo.relationshipStatus || 'single',
    gender: initialPersonalInfo.gender || 'man',
    pronouns: initialPersonalInfo.pronouns || 'he/him',
    heightCm: initialPersonalInfo.heightCm || 175,
    bodyType: initialPersonalInfo.bodyType || 'average',
    hasKids: initialPersonalInfo.hasKids || 'no',
    smoking: initialPersonalInfo.smoking || 'never',
    drinking: initialPersonalInfo.drinking || 'socially',
    religion: initialPersonalInfo.religion || 'prefer_not_to_say',
  });

  const [preferences, setPreferences] = useState<Partial<DatingPreferences>>({
    lookingForGender: initialPreferences.lookingForGender || ['woman'],
    ageMin: initialPreferences.ageMin || 22,
    ageMax: initialPreferences.ageMax || 35,
    maxDistanceKm: initialPreferences.maxDistanceKm || 50,
    relationshipStatusPref: initialPreferences.relationshipStatusPref || ['single'],
    heightMinCm: initialPreferences.heightMinCm,
    heightMaxCm: initialPreferences.heightMaxCm,
    bodyTypePref: initialPreferences.bodyTypePref || [],
    hasKidsPref: initialPreferences.hasKidsPref || [],
    smokingPref: initialPreferences.smokingPref || ['never', 'socially'],
    drinkingPref: initialPreferences.drinkingPref || ['never', 'socially', 'regularly'],
    religionPref: initialPreferences.religionPref || [],
    dealbreakers: initialPreferences.dealbreakers || [],
  });

  const steps = [
    {
      title: 'About You',
      subtitle: 'Tell us about yourself',
      icon: <User size={24} color="white" />,
      component: 'personal',
    },
    {
      title: 'Your Preferences',
      subtitle: 'Who are you looking to meet?',
      icon: <Heart size={24} color="white" />,
      component: 'preferences',
    },
  ];

  const updatePersonalInfo = (field: keyof PersonalInfo, value: any) => {
    setPersonalInfo(prev => ({ ...prev, [field]: value }));
  };

  const updatePreferences = (field: keyof DatingPreferences, value: any) => {
    setPreferences(prev => ({ ...prev, [field]: value }));
  };

  const toggleArrayPreference = (field: keyof DatingPreferences, value: any) => {
    setPreferences(prev => {
      const currentArray = (prev[field] as any[]) || [];
      const newArray = currentArray.includes(value)
        ? currentArray.filter(item => item !== value)
        : [...currentArray, value];
      return { ...prev, [field]: newArray };
    });
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (isSaving) {
      return;
    }

    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    } else if (onBack) {
      onBack();
    }
  };

  const handleComplete = async () => {
    if (isSaving) {
      return;
    }

    if (!personalInfo.relationshipStatus || !personalInfo.gender) {
      Alert.alert('Missing Information', 'Please fill in all required fields');
      return;
    }

    if (!preferences.lookingForGender || preferences.lookingForGender.length === 0) {
      Alert.alert('Missing Preferences', 'Please select who you\'re looking to date');
      return;
    }

    console.log('DatingPreferencesForm: Completing with data:', {
      personalInfo,
      preferences,
      timestamp: new Date().toISOString()
    });

    setIsSaving(true);

    try {
      await onComplete(personalInfo, preferences);
    } catch (error) {
      console.error('DatingPreferencesForm: Error during completion:', error);
      Alert.alert('Error', 'Failed to save preferences. Please try again.');
      setIsSaving(false);
    }
  };

  const renderPersonalInfoStep = () => (
    <ScrollView style={styles.stepContent} showsVerticalScrollIndicator={false}>
      {/* Relationship Status */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Relationship Status</Text>
        <View style={styles.optionsGrid}>
          {RELATIONSHIP_STATUS_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.relationshipStatus === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('relationshipStatus', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.relationshipStatus === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Gender */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Gender</Text>
        <View style={styles.optionsGrid}>
          {GENDER_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.gender === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('gender', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.gender === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Pronouns */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pronouns</Text>
        <View style={styles.optionsGrid}>
          {PRONOUN_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.pronouns === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('pronouns', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.pronouns === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Height */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Height</Text>
        <View style={styles.heightContainer}>
          <TextInput
            style={styles.heightInput}
            value={personalInfo.heightCm.toString()}
            onChangeText={(text) => {
              const height = parseInt(text) || 175;
              updatePersonalInfo('heightCm', Math.max(120, Math.min(250, height)));
            }}
            keyboardType="numeric"
            placeholder="175"
          />
          <Text style={styles.heightUnit}>cm</Text>
          <Text style={styles.heightFeet}>
            ({Math.floor(personalInfo.heightCm / 30.48)}'{Math.round((personalInfo.heightCm % 30.48) / 2.54)}")
          </Text>
        </View>
      </View>

      {/* Body Type */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Body Type</Text>
        <View style={styles.optionsGrid}>
          {BODY_TYPE_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.bodyType === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('bodyType', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.bodyType === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Kids */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Kids</Text>
        <View style={styles.optionsGrid}>
          {KIDS_STATUS_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.hasKids === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('hasKids', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.hasKids === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Lifestyle */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Smoking</Text>
        <View style={styles.optionsGrid}>
          {SMOKING_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.smoking === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('smoking', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.smoking === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Drinking</Text>
        <View style={styles.optionsGrid}>
          {DRINKING_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.drinking === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('drinking', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.drinking === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Religion</Text>
        <View style={styles.optionsGrid}>
          {RELIGION_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                personalInfo.religion === option.value && styles.optionButtonSelected,
              ]}
              onPress={() => updatePersonalInfo('religion', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  personalInfo.religion === option.value && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );

  const renderPreferencesStep = () => (
    <ScrollView style={styles.stepContent} showsVerticalScrollIndicator={false}>
      {/* Looking For */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Looking to Date</Text>
        <Text style={styles.sectionSubtitle}>Select all that apply</Text>
        <View style={styles.optionsGrid}>
          {GENDER_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                preferences.lookingForGender?.includes(option.value) && styles.optionButtonSelected,
              ]}
              onPress={() => toggleArrayPreference('lookingForGender', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  preferences.lookingForGender?.includes(option.value) && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Age Range */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Age Range</Text>
        <View style={styles.rangeContainer}>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Min</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={preferences.ageMin?.toString() || '18'}
              onChangeText={(text) => {
                const age = parseInt(text) || 18;
                updatePreferences('ageMin', Math.max(18, Math.min(100, age)));
              }}
              keyboardType="numeric"
            />
          </View>
          <Text style={styles.rangeSeparator}>to</Text>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Max</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={preferences.ageMax?.toString() || '35'}
              onChangeText={(text) => {
                const age = parseInt(text) || 35;
                updatePreferences('ageMax', Math.max(18, Math.min(100, age)));
              }}
              keyboardType="numeric"
            />
          </View>
        </View>
      </View>

      {/* Distance */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Maximum Distance</Text>
        <View style={styles.distanceContainer}>
          <TextInput
            style={styles.distanceInput}
            value={preferences.maxDistanceKm?.toString() || '50'}
            onChangeText={(text) => {
              const distance = parseInt(text) || 50;
              updatePreferences('maxDistanceKm', Math.max(1, Math.min(500, distance)));
            }}
            keyboardType="numeric"
          />
          <Text style={styles.distanceUnit}>km</Text>
        </View>
      </View>

      {/* Height Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Height Preference (Optional)</Text>
        <View style={styles.rangeContainer}>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Min</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={preferences.heightMinCm?.toString() || ''}
              onChangeText={(text) => {
                const height = text ? parseInt(text) : undefined;
                updatePreferences('heightMinCm', height ? Math.max(120, Math.min(250, height)) : undefined);
              }}
              keyboardType="numeric"
              placeholder="Any"
            />
          </View>
          <Text style={styles.rangeSeparator}>to</Text>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Max</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={preferences.heightMaxCm?.toString() || ''}
              onChangeText={(text) => {
                const height = text ? parseInt(text) : undefined;
                updatePreferences('heightMaxCm', height ? Math.max(120, Math.min(250, height)) : undefined);
              }}
              keyboardType="numeric"
              placeholder="Any"
            />
          </View>
        </View>
      </View>

      {/* Body Type Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Body Type Preferences</Text>
        <Text style={styles.sectionSubtitle}>Select all acceptable (leave empty for no preference)</Text>
        <View style={styles.optionsGrid}>
          {BODY_TYPE_OPTIONS.filter(opt => opt.value !== 'prefer_not_to_say').map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                preferences.bodyTypePref?.includes(option.value) && styles.optionButtonSelected,
              ]}
              onPress={() => toggleArrayPreference('bodyTypePref', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  preferences.bodyTypePref?.includes(option.value) && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Kids Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Kids Preferences</Text>
        <Text style={styles.sectionSubtitle}>Select all acceptable</Text>
        <View style={styles.optionsGrid}>
          {KIDS_STATUS_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                preferences.hasKidsPref?.includes(option.value) && styles.optionButtonSelected,
              ]}
              onPress={() => toggleArrayPreference('hasKidsPref', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  preferences.hasKidsPref?.includes(option.value) && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Smoking Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Smoking Preferences</Text>
        <View style={styles.optionsGrid}>
          {SMOKING_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                preferences.smokingPref?.includes(option.value) && styles.optionButtonSelected,
              ]}
              onPress={() => toggleArrayPreference('smokingPref', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  preferences.smokingPref?.includes(option.value) && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Drinking Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Drinking Preferences</Text>
        <View style={styles.optionsGrid}>
          {DRINKING_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                preferences.drinkingPref?.includes(option.value) && styles.optionButtonSelected,
              ]}
              onPress={() => toggleArrayPreference('drinkingPref', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  preferences.drinkingPref?.includes(option.value) && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Religion Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Religion Preferences</Text>
        <Text style={styles.sectionSubtitle}>Select all acceptable (leave empty for no preference)</Text>
        <View style={styles.optionsGrid}>
          {RELIGION_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                preferences.religionPref?.includes(option.value) && styles.optionButtonSelected,
              ]}
              onPress={() => toggleArrayPreference('religionPref', option.value)}>
              <Text
                style={[
                  styles.optionText,
                  preferences.religionPref?.includes(option.value) && styles.optionTextSelected,
                ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScrollView>
  );

  const renderStepContent = () => {
    switch (steps[currentStep].component) {
      case 'personal':
        return renderPersonalInfoStep();
      case 'preferences':
        return renderPreferencesStep();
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
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <ArrowLeft size={24} color="white" />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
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

          <View style={styles.headerRight} />
        </View>

        {/* Step Header */}
        <View style={styles.stepHeader}>
          <View style={styles.stepIconContainer}>
            {steps[currentStep].icon}
          </View>
          <Text style={styles.stepTitle}>{steps[currentStep].title}</Text>
          <Text style={styles.stepSubtitle}>{steps[currentStep].subtitle}</Text>
        </View>

        {/* Content */}
        <View style={styles.content}>
          {renderStepContent()}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.nextButton,
              isSaving && styles.nextButtonDisabled
            ]}
            onPress={handleNext}
            disabled={isSaving}>
            <Text style={styles.nextButtonText}>
              {isSaving ? 'Saving...' : (currentStep === steps.length - 1 ? 'Complete' : 'Next')}
            </Text>
            {!isSaving && <ArrowRight size={20} color="white" />}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    padding: 8,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerRight: {
    width: 40, // Balance the back button
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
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
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: 'rgba(255,255,255,0.8)',
  },
  stepHeader: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  stepIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  stepTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  stepContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    marginBottom: 16,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  optionButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: '45%',
    alignItems: 'center',
  },
  optionButtonSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  optionText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#666',
  },
  optionTextSelected: {
    color: 'white',
  },
  heightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heightInput: {
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    width: 80,
    textAlign: 'center',
  },
  heightUnit: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  heightFeet: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#999',
  },
  rangeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  rangeInput: {
    alignItems: 'center',
  },
  rangeLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginBottom: 8,
  },
  rangeTextInput: {
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    width: 80,
    textAlign: 'center',
  },
  rangeSeparator: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  distanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  distanceInput: {
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    width: 100,
    textAlign: 'center',
  },
  distanceUnit: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: 'white',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: 25,
    paddingVertical: 16,
    gap: 8,
  },
  nextButtonDisabled: {
    opacity: 0.5,
    backgroundColor: '#999',
  },
  nextButtonText: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
});