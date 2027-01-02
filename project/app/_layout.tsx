import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, View, Text } from 'react-native';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold
} from '@expo-google-fonts/inter';
import { SplashScreen as ExpoSplashScreen } from 'expo-router';
import { SplashScreen } from '@/components/SplashScreen';
import { useAuth } from '@/hooks/useAuth';
import { proximityService } from '@/services/ProximityService';
import { supabase, hasSupabaseConfig } from '@/lib/supabase';
import { databaseInitService } from '@/services/DatabaseInitService';
import {
  ProximityTrackingContext,
  ProximityTrackingStatus,
} from '@/hooks/ProximityTrackingContext';

ExpoSplashScreen.preventAutoHideAsync();

function DevConfigBanner() {
  if (!__DEV__ || hasSupabaseConfig) return null;

  return (
    <View style={{
      position: 'absolute',
      top: 50,
      left: 20,
      right: 20,
      backgroundColor: '#ff9800',
      padding: 12,
      borderRadius: 8,
      zIndex: 9999,
    }}>
      <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>
        ⚠️ Supabase Not Configured
      </Text>
      <Text style={{ color: 'white', fontSize: 12, marginTop: 4 }}>
        Rebuild dev client after adding env vars to .env
      </Text>
    </View>
  );
}

export default function RootLayout() {
  useFrameworkReady();
  const [showSplash, setShowSplash] = useState(true);
  const { user, loading: authLoading } = useAuth();
  const [proximityTrackingStatus, setProximityTrackingStatus] =
    useState<ProximityTrackingStatus>('idle');
  const [isProximityTracking, setIsProximityTracking] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });

  // Test Supabase connection on app start
  useEffect(() => {
    const initializeApp = async () => {
      // Skip all Supabase operations if config is missing
      if (!hasSupabaseConfig) {
        if (__DEV__) {
          console.warn('⚠️ RootLayout: Supabase not configured');
          console.warn('🔧 App will boot but auth features are disabled');
          console.warn('📱 Action needed: Rebuild dev client with env vars');
        }
        return;
      }

      // Skip connection test on web platform
      if (Platform.OS === 'web') {
        console.log('🌐 RootLayout: Web platform, skipping connection tests');
        return;
      }

      // Only run connection tests in development
      if (!__DEV__) {
        return;
      }

      try {
        console.log('🔗 RootLayout: Running dev-mode connection tests');
        console.log('🔗 RootLayout: Initializing app on', Platform.OS);

        // Initialize database schema first
        const { success, error: dbError } = await databaseInitService.initializeDatabase();
        if (success) {
          console.log('✅ RootLayout: Database initialized successfully');
        } else {
          console.error('❌ RootLayout: Database initialization failed:', dbError);
        }

        // Test basic connection
        const { data, error } = await supabase!.from('profiles').select('count').limit(1);

        if (error) {
          console.error('❌ RootLayout: Supabase connection failed:', {
            message: error.message,
            code: error.code,
            platform: Platform.OS
          });
        } else {
          console.log('✅ RootLayout: Supabase connection successful');
        }

        // Test auth status
        const { data: { session }, error: sessionError } = await supabase!.auth.getSession();

        if (sessionError) {
          console.error('❌ RootLayout: Auth session check failed:', {
            message: sessionError.message,
            platform: Platform.OS
          });
        } else {
          console.log('🔍 RootLayout: Auth session check:', {
            hasSession: !!session,
            userEmail: session?.user?.email,
            platform: Platform.OS
          });
        }

      } catch (error) {
        console.error('❌ RootLayout: Connection test failed (non-fatal):', error);
      }
    };

    initializeApp();
  }, []);

  // Debug: Clear browser storage on app start (temporary debug measure)
  useEffect(() => {
    if (Platform.OS === 'web') {
      // Skip storage clearing to avoid unnecessary operations
      return;
      
      console.log('🧹 RootLayout: Clearing browser storage for debug...');
      
      // Log current storage state
      console.log('🔍 RootLayout: Current localStorage keys:', Object.keys(localStorage));
      
      // Clear Supabase auth storage
      const supabaseKeys = Object.keys(localStorage).filter(key => 
        key.includes('supabase') || key.includes('auth')
      );
      
      console.log('🔍 RootLayout: Found Supabase keys:', supabaseKeys);
      
      // Clear them
      supabaseKeys.forEach(key => {
        localStorage.removeItem(key);
        console.log('🗑️ RootLayout: Removed key:', key);
      });
      
      // Also clear session storage
      sessionStorage.clear();
      console.log('🗑️ RootLayout: Cleared sessionStorage');
    } else {
      console.log('📱 RootLayout: Running on', Platform.OS, '- no browser storage to clear');
    }
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      ExpoSplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

    // Initialize GPS + Bluetooth proximity tracking once the user is signed in
  useEffect(() => {
    if (Platform.OS === 'web' || !user?.id) {
        setProximityTrackingStatus('idle');
        setIsProximityTracking(false);
      return;
    }

    let isMounted = true;

    const initializeProximity = async () => {
      setProximityTrackingStatus('initializing');
      setIsProximityTracking(false);

      try {
        const initialized = await proximityService.initialize();
        if (!isMounted) return;

        if (initialized) {
          console.log('Proximity service (GPS + BLE) initialized successfully');
          await proximityService.startProximityTracking(user.id);
          if (isMounted) {
            setProximityTrackingStatus('active');
            setIsProximityTracking(true);
          }
        } else {
          console.log('Proximity service initialization failed or permissions denied');
          setProximityTrackingStatus('permission-denied');
        }
      } catch (error) {
        console.error('Proximity initialization error:', error);
        if (isMounted) {
          setProximityTrackingStatus('error');
        }
      }
    };

    initializeProximity();

    return () => {
      isMounted = false;
      proximityService.stopProximityTracking();
    };
  }, [user?.id]);


  const handleSplashComplete = () => {
    console.log('RootLayout: Splash animation complete');
    setShowSplash(false);
  };

  // Show loading while fonts are loading
  if (!fontsLoaded && !fontError) {
    return null;
  }

  // Show splash screen while app is initializing or auth is loading
  if (showSplash || authLoading) {
    return <SplashScreen onAnimationComplete={handleSplashComplete} />;
  }

  // Debug logging
  console.log('🎯 RootLayout: Auth state - user:', user ? `authenticated (${user.email})` : 'not authenticated');
  console.log('🎯 RootLayout: Auth loading:', authLoading);
  console.log('🎯 RootLayout: Platform:', Platform.OS);

  return (
    <ProximityTrackingContext.Provider
      value={{
        status: proximityTrackingStatus,
        setStatus: setProximityTrackingStatus,
        isTracking: isProximityTracking,
        setIsTracking: setIsProximityTracking,
      }}>
      <DevConfigBanner />
      <Stack screenOptions={{ headerShown: false }}>
        {user ? (
          // User is authenticated - show main app
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        ) : (
          // User is not authenticated - show auth flow
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        )}
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="auto" />
    </ProximityTrackingContext.Provider>
  );
}