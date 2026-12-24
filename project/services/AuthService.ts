import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';
import { Session, User } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import { remoteLogger } from './RemoteLoggingService';
import { profileService } from './ProfileService';

type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export interface AuthUser extends User {
  profile?: Profile;
}

class AuthService {
  async signUp(email: string, password: string, profileData: Omit<ProfileInsert, 'id'>): Promise<{ user: AuthUser | null; error: Error | null }> {
    if (!supabase) {
      return {
        user: null,
        error: new Error('Supabase not configured. Rebuild dev client with env vars.')
      };
    }

    try {
      remoteLogger.info('AuthService: Starting sign up', { email, platform: Platform.OS });
      
      // Sign up the user
      remoteLogger.debug('AuthService: Creating auth user');
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) {
        remoteLogger.error('AuthService: Sign up auth error', {
          message: authError.message,
          status: authError.status,
          platform: Platform.OS
        });
        return { user: null, error: authError };
      }

      if (!authData.user) {
        remoteLogger.error('AuthService: No user returned from sign up');
        return { user: null, error: new Error('User creation failed') };
      }

      remoteLogger.info('AuthService: Auth user created successfully', {
        userId: authData.user.id,
        email: authData.user.email
      });

      // Create the profile
      remoteLogger.debug('AuthService: Creating profile record');
      
      // Clean the profile data to avoid conflicts
      const cleanProfileData = {
        id: authData.user.id,
        name: profileData.name,
        age: profileData.age,
        bio: profileData.bio || '',
        location_name: profileData.location_name || '',
        occupation: profileData.occupation || '',
        verified: false,
        interests: profileData.interests || [],
        relationship_status: profileData.relationship_status,
        gender: profileData.gender,
        pronouns: profileData.pronouns,
        height_cm: profileData.height_cm,
        body_type: profileData.body_type,
        has_kids: profileData.has_kids,
        smoking: profileData.smoking,
        drinking: profileData.drinking,
        religion: profileData.religion,
      };
      
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .insert(cleanProfileData)
        .select()
        .single();

      if (profileError) {
        remoteLogger.error('AuthService: Profile creation error', {
          message: profileError.message,
          code: profileError.code,
          details: profileError.details,
          hint: profileError.hint,
          platform: Platform.OS
        });
        
        // If profile creation fails, return the error but still allow user creation
        remoteLogger.warn('AuthService: Profile creation failed, but user was created successfully');
        return {
          user: authData.user,
          error: new Error('Account created but profile setup incomplete. Please try again.'),
        };
      }

      remoteLogger.info('AuthService: Profile created successfully', {
        profileId: profile.id,
        profileName: profile.name
      });

      return {
        user: {
          ...authData.user,
          profile,
        },
        error: null,
      };
    } catch (error) {
      remoteLogger.error('AuthService: Sign up catch error', {
        message: error.message,
        stack: error.stack,
        platform: Platform.OS
      });
      return { user: null, error: error as Error };
    }
  }

  async signIn(email: string, password: string): Promise<{ user: AuthUser | null; error: Error | null }> {
    if (!supabase) {
      return {
        user: null,
        error: new Error('Supabase not configured. Rebuild dev client with env vars.')
      };
    }

    try {
      remoteLogger.info('AuthService: Starting sign in', { email, platform: Platform.OS });
      
      // Test Supabase connection first
      remoteLogger.debug('AuthService: Testing Supabase connection...');
      try {
        const { data: testData, error: testError } = await supabase.from('profiles').select('count').limit(1);
        if (testError) {
          remoteLogger.error('AuthService: Supabase connection test failed', {
            message: testError.message,
            code: testError.code,
            platform: Platform.OS
          });
        } else {
          remoteLogger.info('AuthService: Supabase connection test passed');
        }
      } catch (connectionError) {
        remoteLogger.error('AuthService: Supabase connection test threw error', {
          message: connectionError.message,
          platform: Platform.OS
        });
      }
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        remoteLogger.error('AuthService: Sign in error', {
          message: error.message,
          status: error.status,
          platform: Platform.OS
        });
        return { user: null, error };
      }

      if (!data.user) {
        remoteLogger.error('AuthService: No user returned from sign in');
        return { user: null, error: new Error('Sign in failed') };
      }

      remoteLogger.info('AuthService: User signed in, ensuring profile exists');

      const { profile: ensuredProfile, error: ensureError } = await profileService.ensureProfile(
        data.user.id,
        data.user.email
      );

      if (ensureError) {
        remoteLogger.error('AuthService: Failed to ensure profile', {
          message: ensureError.message,
          platform: Platform.OS
        });
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError) {
        remoteLogger.error('AuthService: Profile fetch error', {
          message: profileError.message,
          code: profileError.code,
          platform: Platform.OS
        });
        return {
          user: data.user,
          error: null,
        };
      }

      if (!profile) {
        remoteLogger.warn('AuthService: Profile still missing after ensure');
        return {
          user: data.user,
          error: null,
        };
      }

      remoteLogger.info('AuthService: Profile fetched successfully');

      return {
        user: {
          ...data.user,
          profile,
        },
        error: null,
      };
    } catch (error) {
      remoteLogger.error('AuthService: Sign in catch error', {
        message: error.message,
        stack: error.stack,
        platform: Platform.OS
      });
      return { user: null, error: error as Error };
    }
  }

  async signOut(): Promise<{ error: Error | null }> {
    if (!supabase) {
      return { error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('AuthService: Signing out', { platform: Platform.OS });
      
      // Clear any cached data (platform-specific)
      if (Platform.OS === 'web') {
        remoteLogger.debug('AuthService: Clearing browser storage');
        if (typeof window !== 'undefined') {
          localStorage.removeItem('supabase.auth.token');
          sessionStorage.clear();
        }
      } else {
        remoteLogger.debug('AuthService: iOS/Android - relying on Supabase to clear keychain');
      }
      
      const { error } = await supabase.auth.signOut();
      if (error) {
        remoteLogger.error('AuthService: Sign out error', {
          message: error.message,
          platform: Platform.OS
        });
      } else {
        remoteLogger.info('AuthService: Successfully signed out');
      }
      return { error };
    } catch (error) {
      remoteLogger.error('AuthService: Sign out catch error', {
        message: error.message,
        platform: Platform.OS
      });
      return { error: error as Error };
    }
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    if (!supabase) {
      remoteLogger.warn('AuthService: Supabase not configured');
      return null;
    }

    try {
      remoteLogger.debug('AuthService: Getting current user', { platform: Platform.OS });
      
      // Platform-specific storage check
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const storedAuth = localStorage.getItem('supabase.auth.token');
        remoteLogger.debug('AuthService: Browser storage check', {
          hasStoredAuth: !!storedAuth,
          storageKeys: Object.keys(localStorage).filter(key => key.includes('supabase'))
        });
      } else {
        remoteLogger.debug('AuthService: iOS/Android - checking keychain via Supabase');
      }
      
      const { data: { user }, error } = await supabase.auth.getUser();

      if (error) {
        // Check if this is the expected "Auth session missing!" error for unauthenticated users
        if (error.message === 'Auth session missing!') {
          remoteLogger.info('AuthService: No active session (user not authenticated)');
        } else {
          remoteLogger.error('AuthService: Get user error', {
            message: error.message,
            status: error.status,
            platform: Platform.OS
          });
        }
        return null;
      }

      if (!user) {
        remoteLogger.info('AuthService: No current user');
        return null;
      }

      remoteLogger.info('AuthService: Current user found', {
        id: user.id,
        email: user.email,
        createdAt: user.created_at,
        platform: Platform.OS
      });

      const { profile: ensuredProfile, error: ensureError } = await profileService.ensureProfile(
        user.id,
        user.email
      );

      if (ensureError) {
        remoteLogger.error('AuthService: Failed to ensure profile for current user', {
          message: ensureError.message,
          platform: Platform.OS
        });
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profileError) {
        remoteLogger.error('AuthService: Profile fetch error', {
          message: profileError.message,
          code: profileError.code,
          platform: Platform.OS
        });
        remoteLogger.warn('AuthService: Returning user without profile');
        return user;
      }

      if (!profile) {
        remoteLogger.warn('AuthService: Profile still missing after ensure, returning user without profile');
        return user;
      }

      remoteLogger.info('AuthService: Profile fetched for current user');

      return {
        ...user,
        profile,
      };
    } catch (error) {
      remoteLogger.error('AuthService: Get current user catch error', {
        message: error.message,
        stack: error.stack,
        platform: Platform.OS
      });
      return null;
    }
  }

  async updateProfile(profileData: ProfileUpdate): Promise<{ profile: Profile | null; error: Error | null }> {
    if (!supabase) {
      return { profile: null, error: new Error('Supabase not configured') };
    }

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();

      if (userError || !user) {
        return { profile: null, error: new Error('User not authenticated') };
      }

      const { data: profile, error } = await supabase
        .from('profiles')
        .update(profileData)
        .eq('id', user.id)
        .select()
        .single();

      if (error) {
        return { profile: null, error };
      }

      return { profile, error: null };
    } catch (error) {
      return { profile: null, error: error as Error };
    }
  }

  onAuthStateChange(callback: (session: Session | null) => void) {
    if (!supabase) {
      return { data: { subscription: { unsubscribe: () => {} } } };
    }

    return supabase.auth.onAuthStateChange((event, session) => {
      remoteLogger.info('AuthService: Auth state change', {
        event,
        hasSession: !!session,
        userEmail: session?.user?.email,
        timestamp: new Date().toISOString(),
        platform: Platform.OS
      });
      callback(session);
    });
  }

  async resetPassword(email: string): Promise<{ error: Error | null }> {
    if (!supabase) {
      return { error: new Error('Supabase not configured') };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async updatePassword(newPassword: string): Promise<{ error: Error | null }> {
    if (!supabase) {
      return { error: new Error('Supabase not configured') };
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  }
}

export const authService = new AuthService();