import { useState, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { authService, AuthUser } from '@/services/AuthService';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    
    // Get initial session
    const getInitialSession = async () => {
      try {
        console.log('🔍 useAuth: Getting initial session...');
        console.log('📱 Platform:', Platform.OS);
        console.log('🌐 Platform details:', {
          OS: Platform.OS,
          Version: Platform.Version,
          isTV: Platform.isTV,
          isTesting: Platform.isTesting
        });
        
        const currentUser = await authService.getCurrentUser();
        if (mountedRef.current) {
          console.log('🔍 useAuth: Initial user check result:', {
            hasUser: !!currentUser,
            userEmail: currentUser?.email,
            userProfile: !!currentUser?.profile,
            timestamp: new Date().toISOString(),
            platform: Platform.OS
          });
          
          setUser(currentUser);
          setLoading(false);
        }
      } catch (error) {
        console.error('❌ useAuth: Error getting initial session:', error);
        console.error('❌ useAuth: Error details:', {
          message: error.message,
          stack: error.stack,
          platform: Platform.OS
        });
        if (mountedRef.current) {
          setUser(null);
          setLoading(false);
        }
      }
    };

    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = authService.onAuthStateChange(async (session) => {
      if (!mountedRef.current) return;
      
      console.log('🔄 useAuth: Auth state changed:', {
        hasSession: !!session,
        sessionUser: session?.user?.email,
        timestamp: new Date().toISOString(),
        platform: Platform.OS
      });
      
      setSession(session);
      
      if (session?.user) {
        try {
          const currentUser = await authService.getCurrentUser();
          if (mountedRef.current) {
            console.log('✅ useAuth: Setting user from auth change:', {
              userEmail: currentUser?.email,
              hasProfile: !!currentUser?.profile,
              platform: Platform.OS
            });
            setUser(currentUser);
            setLoading(false);
          }
        } catch (error) {
          console.error('❌ useAuth: Error getting current user after auth change:', error);
          if (mountedRef.current) {
            console.log('🔄 useAuth: Using fallback user object');
            setUser(session.user as AuthUser);
            setLoading(false);
          }
        }
      } else {
        if (mountedRef.current) {
          console.log('🚪 useAuth: Clearing user state (signed out)');
          setUser(null);
          setLoading(false);
        }
      }
    });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string, profileData: any) => {
    if (!mountedRef.current) return { user: null, error: new Error('Component unmounted') };
    
    try {
      console.log('📝 useAuth: Signing up user:', email, 'Platform:', Platform.OS);
      const result = await authService.signUp(email, password, profileData);
      
      console.log('📝 useAuth: Sign up result:', {
        success: !result.error,
        error: result.error?.message,
        platform: Platform.OS
      });
      return result;
    } catch (error) {
      console.error('❌ useAuth: Sign up error:', error);
      return { user: null, error: error as Error };
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!mountedRef.current) return { user: null, error: new Error('Component unmounted') };
    
    try {
      console.log('🔑 useAuth: Signing in user:', email, 'Platform:', Platform.OS);
      const result = await authService.signIn(email, password);
      
      console.log('🔑 useAuth: Sign in result:', {
        success: !result.error,
        error: result.error?.message,
        hasUser: !!result.user,
        platform: Platform.OS
      });
      return result;
    } catch (error) {
      console.error('❌ useAuth: Sign in error:', error);
      console.error('❌ useAuth: Sign in error details:', {
        message: error.message,
        stack: error.stack,
        platform: Platform.OS
      });
      return { user: null, error: error as Error };
    }
  };

  const signOut = async () => {
    if (!mountedRef.current) return { error: new Error('Component unmounted') };
    
    try {
      console.log('🚪 useAuth: Signing out user, Platform:', Platform.OS);
      const result = await authService.signOut();
      return result;
    } catch (error) {
      console.error('❌ useAuth: Sign out error:', error);
      return { error: error as Error };
    }
  };

  const updateProfile = async (profileData: any) => {
    if (!mountedRef.current) return { error: new Error('Component unmounted') };
    
    try {
      const result = await authService.updateProfile(profileData);
      if (result.profile && user && mountedRef.current) {
        setUser({ ...user, profile: result.profile });
      }
      return result;
    } catch (error) {
      return { profile: null, error: error as Error };
    }
  };

  // Add debug info to return
  console.log('🎯 useAuth: Current state:', {
    hasUser: !!user,
    userEmail: user?.email,
    loading,
    timestamp: new Date().toISOString(),
    platform: Platform.OS
  });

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