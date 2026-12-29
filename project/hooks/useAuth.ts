import { useState, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { authService, AuthUser, SignUpProfileData } from '@/services/AuthService';
import { Database } from '@/types/database';

type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return new Error(String((error as { message: unknown }).message));
  }
  return new Error(String(error));
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const mountedRef = useRef(true);
  const authEventReceivedRef = useRef(false);
  const latestUserIdRef = useRef<string | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingRefresh = () => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    authEventReceivedRef.current = false;

    const getInitialSession = async () => {
      try {
        console.log('useAuth: Getting initial session...', { platform: Platform.OS });

        if (!supabase) {
          if (mountedRef.current) {
            setSession(null);
            setUser(null);
            setLoading(false);
          }
          return;
        }

        const {
          data: { session: initialSession },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!mountedRef.current || authEventReceivedRef.current) return;

        if (sessionError || !initialSession?.user) {
          latestUserIdRef.current = null;
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }

        const userId = initialSession.user.id;
        latestUserIdRef.current = userId;
        setSession(initialSession);
        setUser(initialSession.user as AuthUser);

        try {
          const currentUser = await authService.getCurrentUser();
          if (
            !mountedRef.current ||
            authEventReceivedRef.current ||
            latestUserIdRef.current !== userId
          ) {
            return;
          }

          // Never wipe a valid session user to null if profile hydration returns null
          setUser(
            currentUser && currentUser.id === userId
              ? currentUser
              : (initialSession.user as AuthUser)
          );
        } catch (profileError) {
          const err = toError(profileError);
          console.error('useAuth: Error hydrating initial profile:', err.message);
        } finally {
          if (mountedRef.current && !authEventReceivedRef.current) {
            setLoading(false);
          }
        }
      } catch (error) {
        const err = toError(error);
        console.error('useAuth: Error getting initial session:', err.message);
        if (mountedRef.current && !authEventReceivedRef.current) {
          setSession(null);
          setUser(null);
          setLoading(false);
        }
      }
    };

    getInitialSession();

    const {
      data: { subscription },
    } = authService.onAuthStateChange((nextSession) => {
      if (!mountedRef.current) return;

      authEventReceivedRef.current = true;
      clearPendingRefresh();

      console.log('useAuth: Auth state changed', {
        hasSession: !!nextSession,
        platform: Platform.OS,
      });

      if (nextSession?.user) {
        const userId = nextSession.user.id;
        latestUserIdRef.current = userId;
        setSession(nextSession);
        // Preserve already-loaded profile when refreshing token/user metadata
        setUser((prev) =>
          prev?.id === userId
            ? { ...(nextSession.user as AuthUser), profile: prev.profile }
            : (nextSession.user as AuthUser)
        );
        setLoading(false);

        // Defer profile hydration outside the auth listener callback to avoid lock contention
        refreshTimerRef.current = setTimeout(async () => {
          try {
            const currentUser = await authService.getCurrentUser();
            if (!mountedRef.current || latestUserIdRef.current !== userId) return;

            if (currentUser && currentUser.id === userId) {
              setUser(currentUser);
            }
          } catch (error) {
            const err = toError(error);
            console.error('useAuth: Error refreshing user after auth change:', err.message);
          }
        }, 0);
      } else {
        latestUserIdRef.current = null;
        setSession(null);
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      mountedRef.current = false;
      clearPendingRefresh();
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (
    email: string,
    password: string,
    profileData: SignUpProfileData
  ): Promise<{ user: AuthUser | null; session: Session | null; error: Error | null }> => {
    if (!mountedRef.current) {
      return { user: null, session: null, error: new Error('Component unmounted') };
    }

    try {
      console.log('useAuth: Signing up user', { platform: Platform.OS });
      const result = await authService.signUp(email, password, profileData);

      console.log('useAuth: Sign up result', {
        success: !result.error,
        hasSession: !!result.session,
        error: result.error?.message,
        platform: Platform.OS,
      });

      if (!result.error && result.session && result.user && mountedRef.current) {
        latestUserIdRef.current = result.user.id;
        setSession(result.session);
        setUser(result.user);
        setLoading(false);
      }

      return result;
    } catch (error) {
      const err = toError(error);
      console.error('useAuth: Sign up error:', err.message);
      return { user: null, session: null, error: err };
    }
  };

  const signIn = async (
    email: string,
    password: string
  ): Promise<{ user: AuthUser | null; error: Error | null }> => {
    if (!mountedRef.current) {
      return { user: null, error: new Error('Component unmounted') };
    }

    try {
      console.log('useAuth: Signing in user', { platform: Platform.OS });
      const result = await authService.signIn(email, password);

      console.log('useAuth: Sign in result', {
        success: !result.error,
        hasUser: !!result.user,
        error: result.error?.message,
        platform: Platform.OS,
      });

      if (!result.error && result.user && mountedRef.current) {
        latestUserIdRef.current = result.user.id;
        setUser(result.user);
        setLoading(false);
      }

      return result;
    } catch (error) {
      const err = toError(error);
      console.error('useAuth: Sign in error:', err.message);
      return { user: null, error: err };
    }
  };

  const signOut = async (): Promise<{ error: Error | null }> => {
    if (!mountedRef.current) {
      return { error: new Error('Component unmounted') };
    }

    try {
      console.log('useAuth: Signing out user', { platform: Platform.OS });
      return await authService.signOut();
    } catch (error) {
      const err = toError(error);
      console.error('useAuth: Sign out error:', err.message);
      return { error: err };
    }
  };

  const updateProfile = async (
    profileData: ProfileUpdate & { username?: string | null }
  ): Promise<{ profile: Profile | null; error: Error | null }> => {
    if (!mountedRef.current) {
      return { profile: null, error: new Error('Component unmounted') };
    }

    try {
      const result = await authService.updateProfile(profileData);
      if (result.profile && mountedRef.current) {
        const updatedProfile = result.profile;
        setUser((prev) => (prev ? { ...prev, profile: updatedProfile } : prev));
      }
      return result;
    } catch (error) {
      return { profile: null, error: toError(error) };
    }
  };

  return {
    user,
    session,
    loading,
    signUp,
    signIn,
    signOut,
    updateProfile,
  };
}
