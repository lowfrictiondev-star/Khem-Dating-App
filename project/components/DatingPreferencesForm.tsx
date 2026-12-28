import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Heart,
  ArrowRight,
  ArrowLeft,
  User,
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

const MIN_HEIGHT_CM = 120;
const MAX_HEIGHT_CM = 250;
const MIN_AGE = 18;
const MAX_AGE = 100;
const MIN_DISTANCE_KM = 1;
const MAX_DISTANCE_KM = 500;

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

function sanitizeDigits(text: string): string {
  return text.replace(/[^0-9]/g, '');
}

function parseInteger(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatFeetInches(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

function toPositiveNumber(value: number | undefined | null, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

export function DatingPreferencesForm({
  onComplete,
  onBack,
  initialPersonalInfo = {},
  initialPreferences = {},
  isEditing = false,
}: DatingPreferencesFormProps) {
  const initialHeightCm = toPositiveNumber(initialPersonalInfo.heightCm, 175);
  const initialAgeMin = toPositiveNumber(initialPreferences.ageMin, 22);
  const initialAgeMax = toPositiveNumber(initialPreferences.ageMax, 35);
  const initialMaxDistanceKm = toPositiveNumber(initialPreferences.maxDistanceKm, 50);

  const [currentStep, setCurrentStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    relationshipStatus: initialPersonalInfo.relationshipStatus || 'single',
    gender: initialPersonalInfo.gender || 'man',
    pronouns: initialPersonalInfo.pronouns || 'he/him',
    heightCm: initialHeightCm,
    bodyType: initialPersonalInfo.bodyType || 'average',
    hasKids: initialPersonalInfo.hasKids || 'no',
    smoking: initialPersonalInfo.smoking || 'never',
    drinking: initialPersonalInfo.drinking || 'socially',
    religion: initialPersonalInfo.religion || 'prefer_not_to_say',
  });

  const [preferences, setPreferences] = useState<Partial<DatingPreferences>>({
    lookingForGender: initialPreferences.lookingForGender || ['woman'],
    ageMin: initialAgeMin,
    ageMax: initialAgeMax,
    maxDistanceKm: initialMaxDistanceKm,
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

  // Raw string drafts so inputs never snap or clamp mid-keystroke
  const [heightText, setHeightText] = useState(String(initialHeightCm));
  const [ageMinText, setAgeMinText] = useState(String(initialAgeMin));
  const [ageMaxText, setAgeMaxText] = useState(String(initialAgeMax));
  const [maxDistanceText, setMaxDistanceText] = useState(String(initialMaxDistanceKm));
  const [heightMinText, setHeightMinText] = useState(
    typeof initialPreferences.heightMinCm === 'number' && initialPreferences.heightMinCm > 0
      ? String(initialPreferences.heightMinCm)
      : ''
  );
  const [heightMaxText, setHeightMaxText] = useState(
    typeof initialPreferences.heightMaxCm === 'number' && initialPreferences.heightMaxCm > 0
      ? String(initialPreferences.heightMaxCm)
      : ''
  );

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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

  const toggleArrayPreference = (field: keyof DatingPreferences, value: any) => {
    setPreferences(prev => {
      const currentArray = (prev[field] as any[]) || [];
      const newArray = currentArray.includes(value)
        ? currentArray.filter(item => item !== value)
        : [...currentArray, value];
      return { ...prev, [field]: newArray };
    });
  };

  const validatePersonalHeight = (): number | null => {
    const parsed = parseInteger(heightText);
    if (parsed === null || parsed < MIN_HEIGHT_CM || parsed > MAX_HEIGHT_CM) {
      Alert.alert(
        'Invalid Height',
        `Please enter your height between ${MIN_HEIGHT_CM} and ${MAX_HEIGHT_CM} cm.`
      );
      return null;
    }
    return parsed;
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      const validatedHeight = validatePersonalHeight();
      if (validatedHeight === null) return;
      updatePersonalInfo('heightCm', validatedHeight);
      setCurrentStep(currentStep + 1);
    } else {
      void handleComplete();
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

    const validatedHeight = validatePersonalHeight();
    if (validatedHeight === null) {
      setCurrentStep(0);
      return;
    }

    if (!preferences.lookingForGender || preferences.lookingForGender.length === 0) {
      Alert.alert('Missing Preferences', "Please select who you're looking to date");
      return;
    }

    const ageMin = parseInteger(ageMinText);
    const ageMax = parseInteger(ageMaxText);
    if (
      ageMin === null ||
      ageMin < MIN_AGE ||
      ageMin > MAX_AGE ||
      ageMax === null ||
      ageMax < MIN_AGE ||
      ageMax > MAX_AGE
    ) {
      Alert.alert(
        'Invalid Age Range',
        `Please enter ages between ${MIN_AGE} and ${MAX_AGE}.`
      );
      return;
    }

    if (ageMin > ageMax) {
      Alert.alert(
        'Invalid Age Range',
        'Minimum age cannot be greater than maximum age.'
      );
      return;
    }

    const maxDistanceKm = parseInteger(maxDistanceText);
    if (
      maxDistanceKm === null ||
      maxDistanceKm < MIN_DISTANCE_KM ||
      maxDistanceKm > MAX_DISTANCE_KM
    ) {
      Alert.alert(
        'Invalid Distance',
        `Please enter a maximum distance between ${MIN_DISTANCE_KM} and ${MAX_DISTANCE_KM} km.`
      );
      return;
    }

    const heightMinCm = heightMinText.trim() === '' ? undefined : parseInteger(heightMinText);
    const heightMaxCm = heightMaxText.trim() === '' ? undefined : parseInteger(heightMaxText);

    if (
      heightMinCm !== undefined &&
      (heightMinCm === null || heightMinCm < MIN_HEIGHT_CM || heightMinCm > MAX_HEIGHT_CM)
    ) {
      Alert.alert(
        'Invalid Height Preference',
        `Minimum height must be between ${MIN_HEIGHT_CM} and ${MAX_HEIGHT_CM} cm, or left blank.`
      );
      return;
    }

    if (
      heightMaxCm !== undefined &&
      (heightMaxCm === null || heightMaxCm < MIN_HEIGHT_CM || heightMaxCm > MAX_HEIGHT_CM)
    ) {
      Alert.alert(
        'Invalid Height Preference',
        `Maximum height must be between ${MIN_HEIGHT_CM} and ${MAX_HEIGHT_CM} cm, or left blank.`
      );
      return;
    }

    if (
      heightMinCm !== undefined &&
      heightMaxCm !== undefined &&
      heightMinCm > heightMaxCm
    ) {
      Alert.alert(
        'Invalid Height Preference',
        'Minimum height cannot be greater than maximum height.'
      );
      return;
    }

    const finalPersonalInfo: PersonalInfo = {
      ...personalInfo,
      heightCm: validatedHeight,
    };

    const finalPreferences: Partial<DatingPreferences> = {
      ...preferences,
      ageMin,
      ageMax,
      maxDistanceKm,
      heightMinCm,
      heightMaxCm,
    };

    setPersonalInfo(finalPersonalInfo);
    setPreferences(finalPreferences);

    setIsSaving(true);
    try {
      await onComplete(finalPersonalInfo, finalPreferences);
    } catch (error) {
      console.error('DatingPreferencesForm: Error during completion:', error);
      Alert.alert('Error', 'Failed to save preferences. Please try again.');
    } finally {
      if (mountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  const parsedHeightPreview = parseInteger(heightText);
  const heightPreviewLabel =
    parsedHeightPreview !== null &&
    parsedHeightPreview >= MIN_HEIGHT_CM &&
    parsedHeightPreview <= MAX_HEIGHT_CM
      ? `(${formatFeetInches(parsedHeightPreview)})`
      : `(${MIN_HEIGHT_CM}–${MAX_HEIGHT_CM} cm)`;

  const getHeightHint = (text: string): string => {
    if (text.trim() === '') return '';
    const parsed = parseInteger(text);
    if (parsed !== null && parsed >= MIN_HEIGHT_CM && parsed <= MAX_HEIGHT_CM) {
      return formatFeetInches(parsed);
    }
    return `${MIN_HEIGHT_CM}–${MAX_HEIGHT_CM} cm`;
  };

  const renderPersonalInfoStep = () => (
    <ScrollView
      style={styles.stepContent}
      contentContainerStyle={styles.stepContentContainer}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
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
            value={heightText}
            onChangeText={(text) => setHeightText(sanitizeDigits(text))}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="175"
            placeholderTextColor="#999"
          />
          <Text style={styles.heightUnit}>cm</Text>
          <Text style={styles.heightFeet}>{heightPreviewLabel}</Text>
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
    <ScrollView
      style={styles.stepContent}
      contentContainerStyle={styles.stepContentContainer}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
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
              value={ageMinText}
              onChangeText={(text) => setAgeMinText(sanitizeDigits(text))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="18"
              placeholderTextColor="#999"
            />
          </View>
          <Text style={styles.rangeSeparator}>to</Text>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Max</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={ageMaxText}
              onChangeText={(text) => setAgeMaxText(sanitizeDigits(text))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="35"
              placeholderTextColor="#999"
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
            value={maxDistanceText}
            onChangeText={(text) => setMaxDistanceText(sanitizeDigits(text))}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="50"
            placeholderTextColor="#999"
          />
          <Text style={styles.distanceUnit}>
            km ({MIN_DISTANCE_KM}–{MAX_DISTANCE_KM})
          </Text>
        </View>
      </View>

      {/* Height Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Height Preference (Optional)</Text>
        <View style={styles.rangeContainer}>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Min (cm)</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={heightMinText}
              onChangeText={(text) => setHeightMinText(sanitizeDigits(text))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="Any"
              placeholderTextColor="#999"
            />
            <Text style={styles.rangeHint}>{getHeightHint(heightMinText)}</Text>
          </View>
          <Text style={styles.rangeSeparator}>to</Text>
          <View style={styles.rangeInput}>
            <Text style={styles.rangeLabel}>Max (cm)</Text>
            <TextInput
              style={styles.rangeTextInput}
              value={heightMaxText}
              onChangeText={(text) => setHeightMaxText(sanitizeDigits(text))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="Any"
              placeholderTextColor="#999"
            />
            <Text style={styles.rangeHint}>{getHeightHint(heightMaxText)}</Text>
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

  const finalButtonLabel = isEditing ? 'Save' : 'Complete';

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

        {/* Content & Footer */}
        <KeyboardAvoidingView
          style={styles.keyboardArea}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.content}>
            {renderStepContent()}
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[
                styles.nextButton,
                isSaving && styles.nextButtonDisabled,
              ]}
              onPress={handleNext}
              disabled={isSaving}>
              <Text style={styles.nextButtonText}>
                {isSaving
                  ? 'Saving...'
                  : currentStep === steps.length - 1
                    ? finalButtonLabel
                    : 'Next'}
              </Text>
              {!isSaving && <ArrowRight size={20} color="white" />}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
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
    width: 40,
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
  keyboardArea: {
    flex: 1,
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
  stepContentContainer: {
    paddingBottom: 24,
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
    alignItems: 'flex-start',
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
    width: 84,
    textAlign: 'center',
  },
  rangeHint: {
    marginTop: 4,
    minHeight: 16,
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
  },
  rangeSeparator: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginTop: 36,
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
