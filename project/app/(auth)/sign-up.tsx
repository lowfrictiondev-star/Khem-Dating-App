import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import { Zap, Mail, Lock, User, MapPin, Briefcase, Eye, EyeOff, ArrowLeft } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { DatingPreferencesForm } from '@/components/DatingPreferencesForm';
import { DatingPreferences } from '@/types/DatingPreferences';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/colors';

export default function SignUpScreen() {
  const [showPreferencesForm, setShowPreferencesForm] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    name: '',
    age: '',
    location: '',
    occupation: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { signUp } = useAuth();
  const [pendingProfileData, setPendingProfileData] = useState<any>(null);

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
  };

  const validateForm = () => {
    if (!formData.email || !formData.password || !formData.name || !formData.age) {
      setError('Please fill in all required fields');
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return false;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return false;
    }

    const age = parseInt(formData.age);
    if (isNaN(age) || age < 18 || age > 100) {
      setError('Please enter a valid age (18-100)');
      return false;
    }

    return true;
  };

  const handleInitialSignUp = async () => {
    if (!validateForm()) return;

    const profileData = {
      name: formData.name,
      age: parseInt(formData.age),
      location: formData.location || '',
      occupation: formData.occupation || '',
      bio: '',
      verified: false,
      interests: [],
    };

    setPendingProfileData(profileData);
    setShowPreferencesForm(true);
  };

  const handlePreferencesComplete = async (personalInfo: any, preferences: Partial<DatingPreferences>) => {
    setLoading(true);
    setError(null);
    
    console.log('SignUp: Starting preferences completion process');
    
    const completeProfileData = {
      ...pendingProfileData,
      relationship_status: personalInfo.relationshipStatus,
      gender: personalInfo.gender,
      pronouns: personalInfo.pronouns,
      height_cm: personalInfo.heightCm,
      body_type: personalInfo.bodyType,
      has_kids: personalInfo.hasKids,
      smoking: personalInfo.smoking,
      drinking: personalInfo.drinking,
      religion: personalInfo.religion,
    };

    console.log('SignUp: Attempting to sign up with complete profile:', {
      email: formData.email,
      hasPersonalInfo: !!personalInfo,
      hasPreferences: !!preferences,
      profileData: completeProfileData
    });

    try {
      const { user, error: signUpError } = await signUp(formData.email, formData.password, completeProfileData);

      if (signUpError) {
        console.error('SignUp: Error:', signUpError.message);
        setError(signUpError.message);
        setLoading(false);
        setShowPreferencesForm(false); // Go back to main form
        return;
      }

      if (user) {
        console.log('SignUp: User created successfully, saving preferences...');
        
        // Try to save preferences, but don't fail if it doesn't work
        try {
          console.log('SignUp: Attempting to save dating preferences...');
          
          // Simple preference save without complex service calls
          const { error: prefsError } = await supabase
            .from('dating_preferences')
            .upsert({
              profile_id: user.id,
              looking_for_gender: preferences.lookingForGender || ['woman'],
              age_min: preferences.ageMin || 22,
              age_max: preferences.ageMax || 35,
              max_distance_km: preferences.maxDistanceKm || 50,
              relationship_status_pref: preferences.relationshipStatusPref || ['single'],
              height_min_cm: preferences.heightMinCm,
              height_max_cm: preferences.heightMaxCm,
              body_type_pref: preferences.bodyTypePref || [],
              has_kids_pref: preferences.hasKidsPref || [],
              smoking_pref: preferences.smokingPref || ['never', 'socially'],
              drinking_pref: preferences.drinkingPref || ['never', 'socially', 'regularly'],
              religion_pref: preferences.religionPref || [],
              dealbreakers: preferences.dealbreakers || [],
            });

          if (prefsError) {
            console.warn('SignUp: Preferences save failed, but continuing:', prefsError.message);
          } else {
            console.log('SignUp: Preferences saved successfully');
          }
        } catch (prefsError) {
          console.warn('SignUp: Preferences save threw error, but continuing:', prefsError);
        }
        
        console.log('SignUp: Redirecting to main app');
        
        // Small delay to ensure auth state is updated
        setTimeout(() => {
          router.replace('/(tabs)');
        }, 500);
      } else {
        console.error('SignUp: No user returned');
        setError('Sign up failed. Please try again.');
        setLoading(false);
        setShowPreferencesForm(false);
      }
    } catch (error) {
      console.error('SignUp: Unexpected error during sign up:', error);
      setError('Sign up failed. Please check your connection and try again.');
      setLoading(false);
      setShowPreferencesForm(false);
    }
  };

  const handlePreferencesBack = () => {
    setShowPreferencesForm(false);
    setPendingProfileData(null);
  };

  if (showPreferencesForm) {
    return (
      <DatingPreferencesForm
        onComplete={handlePreferencesComplete}
        onBack={handlePreferencesBack}
      />
    );
  }

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}>
          
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity 
              style={styles.backButton}
              onPress={() => router.back()}>
              <ArrowLeft size={24} color="white" />
            </TouchableOpacity>
            <View style={styles.logoContainer}>
              <Image
                source={require('@/assets/images/in_app_logo.jpg')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.title}>Join Khem</Text>
            <Text style={styles.subtitle}>Create your account to start connecting</Text>
          </View>

          <ScrollView
            style={styles.formContainer}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            
            {/* Error Message */}
            {error && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
            
            {/* Form */}
            <View style={styles.form}>
              <View style={styles.inputContainer}>
                <Mail size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Email *"
                  placeholderTextColor="#999"
                  value={formData.email}
                  onChangeText={(value) => updateFormData('email', value)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.inputContainer}>
                <User size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Full Name *"
                  placeholderTextColor="#999"
                  value={formData.name}
                  onChangeText={(value) => updateFormData('name', value)}
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.inputContainer}>
                <User size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Age *"
                  placeholderTextColor="#999"
                  value={formData.age}
                  onChangeText={(value) => updateFormData('age', value)}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputContainer}>
                <MapPin size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Location"
                  placeholderTextColor="#999"
                  value={formData.location}
                  onChangeText={(value) => updateFormData('location', value)}
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.inputContainer}>
                <Briefcase size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Occupation"
                  placeholderTextColor="#999"
                  value={formData.occupation}
                  onChangeText={(value) => updateFormData('occupation', value)}
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.inputContainer}>
                <Lock size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Password *"
                  placeholderTextColor="#999"
                  value={formData.password}
                  onChangeText={(value) => updateFormData('password', value)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}>
                  {showPassword ? (
                    <EyeOff size={20} color="#666" />
                  ) : (
                    <Eye size={20} color="#666" />
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.inputContainer}>
                <Lock size={20} color="#666" />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm Password *"
                  placeholderTextColor="#999"
                  value={formData.confirmPassword}
                  onChangeText={(value) => updateFormData('confirmPassword', value)}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.eyeButton}>
                  {showConfirmPassword ? (
                    <EyeOff size={20} color="#666" />
                  ) : (
                    <Eye size={20} color="#666" />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.signUpButton, loading && styles.buttonDisabled]}
                onPress={handleInitialSignUp}
                disabled={loading}>
                <Text style={styles.signUpButtonText}>
                  {loading ? 'Creating Account...' : 'Continue'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <Link href="/(auth)/sign-in" asChild>
                <TouchableOpacity>
                  <Text style={styles.signInLink}>Sign In</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </ScrollView>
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
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 20,
    top: 20,
    padding: 8,
    zIndex: 1,
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  logoImage: {
    width: 45,
    height: 45,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  formContainer: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 40,
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    borderWidth: 1,
    borderColor: '#f44336',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
  },
  form: {
    marginBottom: 30,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#333',
    marginLeft: 12,
  },
  eyeButton: {
    padding: 4,
  },
  signUpButton: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  signUpButtonText: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  signInLink: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: colors.accent,
    textDecorationLine: 'underline',
  },
});