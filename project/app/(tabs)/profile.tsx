import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Pencil,
  MapPin,
  Briefcase,
  Heart,
  Star,
  Shield,
  Bell,
  Lock,
  CircleHelp as HelpCircle,
  LogOut,
  RefreshCw,
  ChevronRight,
  Trash2,
} from 'lucide-react-native';
import { PhotoManager } from '@/components/PhotoManager';
import { PrivacySettingsModal } from '@/components/PrivacySettingsModal';
import { NotificationSettingsModal } from '@/components/NotificationSettingsModal';
import { PreferencesEditModal } from '@/components/PreferencesEditModal';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import { privacyService } from '@/services/PrivacyService';
import { accountService } from '@/services/AccountService';
import { notificationService } from '@/services/NotificationService';
import { profileService } from '@/services/ProfileService';
import { datingPreferencesService } from '@/services/DatingPreferencesService';
import { proximityService } from '@/services/ProximityService';
import { useAuth } from '@/hooks/useAuth';
import {
  PrivacySettings,
  NotificationSettings,
  getFullName,
} from '@/types/User';
import { DatingPreferences } from '@/types/DatingPreferences';
import { Database } from '@/types/database';
import { router, useFocusEffect } from 'expo-router';
import { colors } from '@/theme/colors';

type ProfilePhoto = Database['public']['Tables']['profile_photos']['Row'];

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [showOnline, setShowOnline] = useState(true);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [userPhotos, setUserPhotos] = useState<ProfilePhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [datingPreferences, setDatingPreferences] =
    useState<DatingPreferences | null>(null);

  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(
    privacyService.getDefaultPrivacySettings()
  );
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>(notificationService.getNotificationSettings());

  const [profileData, setProfileData] = useState({
    id: user?.id || '',
    username: null as string | null,
    name: '',
    age: 0,
    bio: '',
    location: '',
    occupation: '',
    verified: false,
    interests: [] as string[],
  });

  const loadUserProfile = useCallback(async () => {
    if (!user?.id) return;

    try {
      console.log('Profile: Loading user profile for:', user.id);
      const { profile, error } = await profileService.getProfile(user.id);

      if (error) {
        console.error('Profile: Failed to load profile:', error);
      } else if (profile) {
        setProfileData({
          id: user.id,
          username: profile.username ?? null,
          name: profile.name || '',
          age: profile.age || 0,
          bio: profile.bio || '',
          location: profile.location_name || '',
          occupation: profile.occupation || '',
          verified: profile.verified || false,
          interests: profile.interests || [],
        });

        if (profile.photos && profile.photos.length > 0) {
          console.log('Profile: Loaded photos:', {
            count: profile.photos.length,
            photoIds: profile.photos.map(p => p.id),
          });
          setUserPhotos(profile.photos);
        } else {
          console.log('Profile: No photos found in profile');
          setUserPhotos([]);
        }
      }
    } catch (error) {
      console.error('Profile: Load profile error:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const loadDatingPreferences = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { preferences, error } =
        await datingPreferencesService.getDatingPreferences(user.id);
      if (error) {
        console.error('Failed to load dating preferences:', error);
      } else {
        setDatingPreferences(preferences);
      }
    } catch (error) {
      console.error('Load dating preferences error:', error);
    }
  }, [user?.id]);

  const loadPrivacySettings = useCallback(async () => {
    if (!user?.id) return;

    try {
      const settings = await privacyService.loadUserPrivacySettings(user.id);
      setPrivacySettings(settings);
      proximityService.setUserPrivacySettings(settings);
    } catch (error) {
      console.error('Failed to load privacy settings:', error);
      Alert.alert(
        'Privacy Settings',
        'Your saved privacy settings could not be loaded.'
      );
    }
  }, [user?.id]);

  const initializeServices = useCallback(async () => {
    await notificationService.initialize();
  }, []);

  useEffect(() => {
    loadUserProfile();
    loadPrivacySettings();
    initializeServices();
    loadDatingPreferences();
  }, [
    loadDatingPreferences,
    loadPrivacySettings,
    loadUserProfile,
    initializeServices,
  ]);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        loadUserProfile();
      }
    }, [loadUserProfile, user?.id])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadUserProfile();
    await loadDatingPreferences();
    setRefreshing(false);
  };

  const handleEditProfile = () => {
    router.push('/(tabs)/edit-profile');
  };

  const handlePhotosUpdated = (photos: ProfilePhoto[]) => {
    console.log('📱 Profile: Photos updated callback received:', {
      photosLength: photos.length,
      photoIds: photos.map(p => p.id),
    });
    setUserPhotos(photos);
  };

  const handleSettingsPress = (setting: string) => {
    switch (setting) {
      case 'privacy':
        setShowPrivacyModal(true);
        break;
      case 'notifications':
        setShowNotificationModal(true);
        break;
      case 'preferences':
        setShowPreferencesModal(true);
        break;
      case 'logout':
        handleSignOut();
        break;
      case 'delete-account':
        setShowDeleteAccountModal(true);
        break;
      default:
        console.log('Settings pressed:', setting);
    }
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out of your account?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            setSigningOut(true);

            try {
              console.log('🚪 Profile: Starting sign out process...');

              // Clear any local state
              setUserPhotos([]);

              // Sign out from auth service
              const { error } = await signOut();

              if (error) {
                console.error('🚪 Profile: Sign out error:', error);
                Alert.alert('Error', 'Failed to sign out. Please try again.');
              } else {
                console.log('🚪 Profile: Sign out successful');
                // Navigation will be handled automatically by the auth state change
                // in the root layout, but we can also manually navigate as a fallback
                router.replace('/(auth)');
              }
            } catch (error) {
              console.error('🚪 Profile: Sign out catch error:', error);
              Alert.alert(
                'Error',
                'An unexpected error occurred while signing out.'
              );
            } finally {
              setSigningOut(false);
            }
          },
        },
      ]
    );
  };

  const handlePrivacySettingsSave = async (settings: PrivacySettings) => {
    if (!user?.id) {
      Alert.alert('Privacy Settings', 'Sign in before saving privacy settings.');
      return;
    }

    try {
      await privacyService.saveUserPrivacySettings(user.id, settings);
      setPrivacySettings(settings);
      proximityService.setUserPrivacySettings(settings);
    } catch (error) {
      console.error('Failed to save privacy settings:', error);
      Alert.alert(
        'Privacy Settings',
        'Your privacy settings could not be saved.'
      );
    }
  };

  const handleNotificationSettingsSave = (settings: NotificationSettings) => {
    setNotificationSettings(settings);
    // In a real app, you would save these to your backend
  };

  const handlePreferencesUpdated = () => {
    loadDatingPreferences();
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);

    try {
      console.log('Profile: Starting account deletion');
      const { success, error } = await accountService.deleteAccount();

      if (success) {
        console.log('Profile: Account deleted successfully');
        setShowDeleteAccountModal(false);
        setUserPhotos([]);
        router.replace('/(auth)');
      } else {
        console.error('Profile: Account deletion failed:', error);
        Alert.alert(
          'Error',
          error || 'Failed to delete account. Please try again.'
        );
      }
    } catch (error) {
      console.error('Profile: Account deletion error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={colors.gradient.hero} style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading profile...</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const cleanUsername =
    typeof profileData.username === 'string' &&
    !profileData.username.includes('@')
      ? profileData.username.trim()
      : '';
  const fullName = getFullName(profileData);
  const headerName = fullName || cleanUsername || 'Set your name';
  const showUsernameSubtitle =
    cleanUsername.length > 0 &&
    cleanUsername.toLowerCase() !== headerName.toLowerCase();

  return (
    <LinearGradient colors={colors.gradient.hero} style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={handleRefresh}
              style={styles.refreshButton}>
              <RefreshCw size={20} color="white" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleEditProfile}>
              <Pencil size={24} color="white" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }>
          {/* Profile Card */}
          <View style={styles.profileCard}>
            {/* Photo Manager */}
            <PhotoManager
              profileId={profileData.id}
              photos={userPhotos}
              onPhotosUpdated={handlePhotosUpdated}
              editable={true}
            />

            <View style={styles.profileInfo}>
              <Text
                style={[
                  styles.profileName,
                  !showUsernameSubtitle && styles.profileNameSpacing,
                ]}>
                {headerName}
                {profileData.age > 0 ? `, ${profileData.age}` : ''}
              </Text>

              {showUsernameSubtitle && (
                <Text style={styles.profileUsername}>@{cleanUsername}</Text>
              )}

              {profileData.location ? (
                <View style={styles.infoRow}>
                  <MapPin size={16} color="#666" />
                  <Text style={styles.infoText}>{profileData.location}</Text>
                </View>
              ) : null}

              {profileData.occupation ? (
                <View style={styles.infoRow}>
                  <Briefcase size={16} color="#666" />
                  <Text style={styles.infoText}>{profileData.occupation}</Text>
                </View>
              ) : null}

              {profileData.bio ? (
                <Text style={styles.bio}>{profileData.bio}</Text>
              ) : null}

              {profileData.interests.length > 0 ? (
                <View style={styles.interestsContainer}>
                  {profileData.interests.map((interest, index) => (
                    <View key={index} style={styles.interestTag}>
                      <Text style={styles.interestText}>{interest}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </View>

          {/* Stats Card */}
          <View style={styles.statsCard}>
            <View style={styles.statItem}>
              <Heart size={20} color={colors.accent} />
              <Text style={styles.statNumber}>47</Text>
              <Text style={styles.statLabel}>Likes</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Star size={20} color="#FFD700" />
              <Text style={styles.statNumber}>12</Text>
              <Text style={styles.statLabel}>Super Likes</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Shield size={20} color="#4CAF50" />
              <Text style={styles.statNumber}>8</Text>
              <Text style={styles.statLabel}>Matches</Text>
            </View>
          </View>

          {/* Settings */}
          <View style={styles.settingsSection}>
            <Text style={styles.sectionTitle}>Settings</Text>

            <View style={styles.settingsList}>
              <TouchableOpacity
                style={styles.settingItem}
                onPress={handleEditProfile}>
                <View style={styles.settingLeft}>
                  <Pencil size={20} color="#666" />
                  <Text style={styles.settingText}>Edit Profile</Text>
                </View>
                <ChevronRight size={20} color="#999" />
              </TouchableOpacity>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Bell size={20} color="#666" />
                  <Text style={styles.settingText}>Notifications</Text>
                </View>
                <Switch
                  value={notificationsEnabled}
                  onValueChange={setNotificationsEnabled}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Lock size={20} color="#666" />
                  <Text style={styles.settingText}>Show me online</Text>
                </View>
                <Switch
                  value={showOnline}
                  onValueChange={setShowOnline}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <TouchableOpacity
                style={styles.settingItem}
                onPress={() => handleSettingsPress('privacy')}>
                <View style={styles.settingLeft}>
                  <Shield size={20} color="#666" />
                  <Text style={styles.settingText}>Privacy & Safety</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingItem}
                onPress={() => handleSettingsPress('notifications')}>
                <View style={styles.settingLeft}>
                  <Bell size={20} color="#666" />
                  <Text style={styles.settingText}>Notification Settings</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingItem}
                onPress={() => handleSettingsPress('preferences')}>
                <View style={styles.settingLeft}>
                  <Heart size={20} color="#666" />
                  <Text style={styles.settingText}>Dating Preferences</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingItem}
                onPress={() => handleSettingsPress('help')}>
                <View style={styles.settingLeft}>
                  <HelpCircle size={20} color="#666" />
                  <Text style={styles.settingText}>Help & Support</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingItem, styles.logoutItem]}
                onPress={() => handleSettingsPress('logout')}
                disabled={signingOut}>
                <View style={styles.settingLeft}>
                  <LogOut size={20} color={colors.accent} />
                  <Text style={[styles.settingText, styles.logoutText]}>
                    {signingOut ? 'Signing Out...' : 'Log Out'}
                  </Text>
                </View>
                {signingOut && (
                  <View style={styles.loadingIndicator}>
                    <Text style={styles.loadingText}>...</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Account Section */}
          <View style={styles.accountSection}>
            <Text style={styles.sectionTitle}>Account</Text>

            <View style={styles.settingsList}>
              <TouchableOpacity
                style={[styles.settingItem, styles.deleteAccountItem]}
                onPress={() => handleSettingsPress('delete-account')}>
                <View style={styles.settingLeft}>
                  <Trash2 size={20} color="#DC2626" />
                  <Text style={[styles.settingText, styles.deleteAccountText]}>
                    Delete Account
                  </Text>
                </View>
                <ChevronRight size={20} color="#DC2626" />
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        {/* Privacy Settings Modal */}
        <PrivacySettingsModal
          visible={showPrivacyModal}
          onClose={() => setShowPrivacyModal(false)}
          privacySettings={privacySettings}
          onSave={handlePrivacySettingsSave}
        />

        {/* Notification Settings Modal */}
        <NotificationSettingsModal
          visible={showNotificationModal}
          onClose={() => setShowNotificationModal(false)}
          notificationSettings={notificationSettings}
          onSave={handleNotificationSettingsSave}
        />

        {/* Dating Preferences Modal */}
        <PreferencesEditModal
          visible={showPreferencesModal}
          onClose={() => setShowPreferencesModal(false)}
          profileId={user?.id || ''}
          onPreferencesUpdated={handlePreferencesUpdated}
        />

        {/* Delete Account Modal */}
        <DeleteAccountModal
          visible={showDeleteAccountModal}
          onClose={() => setShowDeleteAccountModal(false)}
          onDelete={handleDeleteAccount}
          isDeleting={deletingAccount}
        />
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
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  refreshButton: {
    padding: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  profileCard: {
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  profileInfo: {
    marginBottom: 20,
  },
  profileName: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 2,
  },
  profileNameSpacing: {
    marginBottom: 12,
  },
  profileUsername: {
    fontSize: 15,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginLeft: 8,
  },
  bio: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#333',
    lineHeight: 22,
    marginVertical: 16,
  },
  interestsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  interestTag: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  interestText: {
    color: '#666',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: 'white',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 16,
  },
  settingsSection: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 16,
  },
  settingsList: {
    backgroundColor: 'white',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#333',
    marginLeft: 12,
  },
  logoutItem: {
    borderBottomWidth: 0,
  },
  logoutText: {
    color: colors.accent,
  },
  loadingIndicator: {
    marginLeft: 12,
  },
  accountSection: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  deleteAccountItem: {
    borderBottomWidth: 0,
  },
  deleteAccountText: {
    color: '#DC2626',
  },
});
