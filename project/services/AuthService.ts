import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';
import { Session, User } from '@supabase/supabase-js';
import { Database } from '@/types/database';
import { remoteLogger } from './RemoteLoggingService';
import { profileService } from './ProfileService';

type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export type SignUpProfileData = Omit<ProfileInsert, 'id'> & {
  username?: string | null;
};

export interface AuthUser extends User {
  profile?: Profile;
}

const USERNAME_REGEX = /^[a-z0-9_.]{3,20}$/;

function normalizeUsername(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return new Error(String((error as { message: unknown }).message));
  }
  return new Error(String(error));
}

function isUsernameConflict(
  error: { code?: string; message?: string; details?: string } | null | undefined
): boolean {
  if (!error) return false;
  const haystack = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return error.code === '23505' && haystack.includes('username');
}

class AuthService {
  async signUp(
    email: string,
    password: string,
    profileData: SignUpProfileData
  ): Promise<{ user: AuthUser | null; session: Session | null; error: Error | null }> {
    if (!supabase) {
      return {
        user: null,
        session: null,
        error: new Error('Supabase not configured. Rebuild dev client with env vars.'),
      };
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const cleanedName = typeof profileData.name === 'string' ? profileData.name.trim() : '';
      const normalizedUsername = normalizeUsername(profileData.username);

      if (!cleanedName) {
        return { user: null, session: null, error: new Error('Please enter your full name.') };
      }

      if (cleanedName.includes('@')) {
        return {
          user: null,
          session: null,
          error: new Error('Please enter your full name, not an email address.'),
        };
      }

      if (normalizedUsername !== null && !USERNAME_REGEX.test(normalizedUsername)) {
        return {
          user: null,
          session: null,
          error: new Error('Username must be 3-20 characters using letters, numbers, underscores, or periods.'),
        };
      }

      // Pre-check username availability via RPC before creating the auth user
      if (normalizedUsername !== null) {
        const { data: isAvailable, error: availabilityError } = await supabase.rpc(
          'is_username_available',
          { p_username: normalizedUsername }
        );

        if (availabilityError) {
          remoteLogger.warn('AuthService: Username availability check failed, falling back to DB constraint', {
            message: availabilityError.message,
            code: availabilityError.code,
            platform: Platform.OS,
          });
        } else if (isAvailable === false) {
          return {
            user: null,
            session: null,
            error: new Error('That username is already taken.'),
          };
        }
      }

      remoteLogger.info('AuthService: Starting sign up', { platform: Platform.OS });

      // Pass username and name in user metadata so on_auth_user_created saves them atomically
      remoteLogger.debug('AuthService: Creating auth user');
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            ...(normalizedUsername ? { username: normalizedUsername } : {}),
            name: cleanedName,
          },
        },
      });

      if (authError) {
        remoteLogger.error('AuthService: Sign up auth error', {
          message: authError.message,
          status: authError.status,
          platform: Platform.OS,
        });
        return {
          user: null,
          session: null,
          error: isUsernameConflict(authError)
            ? new Error('That username is already taken.')
            : authError,
        };
      }

      if (!authData.user) {
        remoteLogger.error('AuthService: No user returned from sign up');
        return { user: null, session: null, error: new Error('User creation failed') };
      }

      remoteLogger.info('AuthService: Auth user created successfully', {
        userId: authData.user.id,
        hasSession: !!authData.session,
      });

      // If Confirm email is enabled (no session yet), skip client-side writes that RLS would reject.
      // The SECURITY DEFINER trigger already created the profile with username + name.
      if (!authData.session) {
        return {
          user: authData.user,
          session: null,
          error: null,
        };
      }

      // Update the trigger-created profile row with the remaining fields;
      // fall back to insert only if no row exists yet.
      remoteLogger.debug('AuthService: Updating trigger-created profile record');
      const profileUpdateFields = {
        ...(normalizedUsername ? { username: normalizedUsername } : {}),
        name: cleanedName,
        age: profileData.age,
        bio: profileData.bio || '',
        location_name: profileData.location_name || '',
        occupation: profileData.occupation || '',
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

      const { data: updatedProfile, error: updateError } = await supabase
        .from('profiles')
        .update(profileUpdateFields)
        .eq('id', authData.user.id)
        .select()
        .maybeSingle();

      if (updateError) {
        remoteLogger.error('AuthService: Profile update error after signUp', {
          message: updateError.message,
          code: updateError.code,
          details: updateError.details,
          hint: updateError.hint,
          platform: Platform.OS,
        });
        return {
          user: authData.user,
          session: authData.session,
          error: isUsernameConflict(updateError)
            ? new Error('That username is already taken.')
            : new Error('Account created but profile setup incomplete. Please try again.'),
        };
      }

      let profile = updatedProfile;

      if (!profile) {
        remoteLogger.warn('AuthService: Trigger row missing after signUp, falling back to insert');
        const { data: insertedProfile, error: insertError } = await supabase
          .from('profiles')
          .insert({
            id: authData.user.id,
            verified: false,
            ...profileUpdateFields,
          })
          .select()
          .single();

        if (insertError) {
          remoteLogger.error('AuthService: Profile fallback insert error', {
            message: insertError.message,
            code: insertError.code,
            details: insertError.details,
            hint: insertError.hint,
            platform: Platform.OS,
          });
          return {
            user: authData.user,
            session: authData.session,
            error: isUsernameConflict(insertError)
              ? new Error('That username is already taken.')
              : new Error('Account created but profile setup incomplete. Please try again.'),
          };
        }

        profile = insertedProfile;
      }

      remoteLogger.info('AuthService: Profile saved successfully', {
        profileId: profile.id,
      });

      return {
        user: {
          ...authData.user,
          profile,
        },
        session: authData.session,
        error: null,
      };
    } catch (error) {
      const err = toError(error);
      remoteLogger.error('AuthService: Sign up catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS,
      });
      return { user: null, session: null, error: err };
    }
  }

  async signIn(email: string, password: string): Promise<{ user: AuthUser | null; error: Error | null }> {
    if (!supabase) {
      return {
        user: null,
        error: new Error('Supabase not configured. Rebuild dev client with env vars.'),
      };
    }

    try {
      remoteLogger.info('AuthService: Starting sign in', { platform: Platform.OS });

      remoteLogger.debug('AuthService: Testing Supabase connection...');
      try {
        const { error: testError } = await supabase.from('profiles').select('count').limit(1);
        if (testError) {
          remoteLogger.error('AuthService: Supabase connection test failed', {
            message: testError.message,
            code: testError.code,
            platform: Platform.OS,
          });
        } else {
          remoteLogger.info('AuthService: Supabase connection test passed');
        }
      } catch (connectionError) {
        const connErr = toError(connectionError);
        remoteLogger.error('AuthService: Supabase connection test threw error', {
          message: connErr.message,
          platform: Platform.OS,
        });
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        remoteLogger.error('AuthService: Sign in error', {
          message: error.message,
          status: error.status,
          platform: Platform.OS,
        });
        return { user: null, error };
      }

      if (!data.user) {
        remoteLogger.error('AuthService: No user returned from sign in');
        return { user: null, error: new Error('Sign in failed') };
      }

      remoteLogger.info('AuthService: User signed in, ensuring profile exists');

      // TODO (Batch 2): inspect/remove data.user.email fallback inside ProfileService.ensureProfile
      const { error: ensureError } = await profileService.ensureProfile(
        data.user.id,
        data.user.email
      );

      if (ensureError) {
        remoteLogger.error('AuthService: Failed to ensure profile', {
          message: ensureError.message,
          platform: Platform.OS,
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
          platform: Platform.OS,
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
      const err = toError(error);
      remoteLogger.error('AuthService: Sign in catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS,
      });
      return { user: null, error: err };
    }
  }

  async signOut(): Promise<{ error: Error | null }> {
    if (!supabase) {
      return { error: new Error('Supabase not configured') };
    }

    try {
      remoteLogger.info('AuthService: Signing out', { platform: Platform.OS });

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
          platform: Platform.OS,
        });
      } else {
        remoteLogger.info('AuthService: Successfully signed out');
      }
      return { error };
    } catch (error) {
      const err = toError(error);
      remoteLogger.error('AuthService: Sign out catch error', {
        message: err.message,
        platform: Platform.OS,
      });
      return { error: err };
    }
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    if (!supabase) {
      remoteLogger.warn('AuthService: Supabase not configured');
      return null;
    }

    try {
      remoteLogger.debug('AuthService: Getting current user', { platform: Platform.OS });

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const storedAuth = localStorage.getItem('supabase.auth.token');
        remoteLogger.debug('AuthService: Browser storage check', {
          hasStoredAuth: !!storedAuth,
          storageKeys: Object.keys(localStorage).filter((key) => key.includes('supabase')),
        });
      } else {
        remoteLogger.debug('AuthService: iOS/Android - checking keychain via Supabase');
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        if (error.message === 'Auth session missing!') {
          remoteLogger.info('AuthService: No active session (user not authenticated)');
        } else {
          remoteLogger.error('AuthService: Get user error', {
            message: error.message,
            status: error.status,
            platform: Platform.OS,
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
        createdAt: user.created_at,
        platform: Platform.OS,
      });

      // TODO (Batch 2): inspect/remove user.email fallback inside ProfileService.ensureProfile
      const { error: ensureError } = await profileService.ensureProfile(
        user.id,
        user.email
      );

      if (ensureError) {
        remoteLogger.error('AuthService: Failed to ensure profile for current user', {
          message: ensureError.message,
          platform: Platform.OS,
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
          platform: Platform.OS,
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
      const err = toError(error);
      remoteLogger.error('AuthService: Get current user catch error', {
        message: err.message,
        stack: err.stack,
        platform: Platform.OS,
      });
      return null;
    }
  }

  async updateProfile(
    profileData: ProfileUpdate & { username?: string | null }
  ): Promise<{ profile: Profile | null; error: Error | null }> {
    if (!supabase) {
      return { profile: null, error: new Error('Supabase not configured') };
    }

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        return { profile: null, error: new Error('User not authenticated') };
      }

      const payload: ProfileUpdate & { username?: string | null } = { ...profileData };

      if (profileData.username !== undefined) {
        const normalizedUsername = normalizeUsername(profileData.username);
        if (normalizedUsername !== null && !USERNAME_REGEX.test(normalizedUsername)) {
          return {
            profile: null,
            error: new Error('Username must be 3-20 characters using letters, numbers, underscores, or periods.'),
          };
        }
        payload.username = normalizedUsername;
      }

      if (typeof profileData.name === 'string') {
        const cleanedName = profileData.name.trim();
        if (cleanedName.includes('@')) {
          return {
            profile: null,
            error: new Error('Please enter your full name, not an email address.'),
          };
        }
        payload.name = cleanedName;
      }

      const { data: profile, error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', user.id)
        .select()
        .single();

      if (error) {
        return {
          profile: null,
          error: isUsernameConflict(error)
            ? new Error('That username is already taken.')
            : error,
        };
      }

      return { profile, error: null };
    } catch (error) {
      return { profile: null, error: toError(error) };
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
        timestamp: new Date().toISOString(),
        platform: Platform.OS,
      });
      callback(session);
    });
  }

  async resetPassword(email: string): Promise<{ error: Error | null }> {
    if (!supabase) {
      return { error: new Error('Supabase not configured') };
    }

    try {
      const redirectTo =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? `${window.location.origin}/reset-password`
          : 'khem://reset-password';

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo,
      });
      return { error };
    } catch (error) {
      return { error: toError(error) };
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
      return { error: toError(error) };
    }
  }
}

export const authService = new AuthService();
