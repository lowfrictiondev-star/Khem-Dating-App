import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const supabaseUrl = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// Platform-specific configuration
const supabaseConfig = {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    storageKey: 'khem-auth-token',
  },
  global: {
    headers: {
      'X-Client-Info': `khem-app-${Platform.OS}`,
    },
  },
  db: {
    schema: 'public',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
};

console.log('🔧 Supabase: Initializing client for platform:', Platform.OS);

// Development diagnostics
if (__DEV__) {
  console.log('🔍 Supabase Config Debug:', {
    platform: Platform.OS,
    sources: {
      expoConfig: {
        url: Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL ? '✓ present' : '✗ missing',
        key: Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY ? '✓ present' : '✗ missing',
      },
      processEnv: {
        url: process.env.EXPO_PUBLIC_SUPABASE_URL ? '✓ present' : '✗ missing',
        key: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ? '✓ present' : '✗ missing',
      },
    },
    finalResult: {
      url: supabaseUrl ? `✓ ${supabaseUrl.substring(0, 30)}...` : '✗ missing',
      key: supabaseAnonKey ? '✓ present (masked)' : '✗ missing',
    }
  });
}

// Export config status BEFORE creating client
export const hasSupabaseConfig = !!(supabaseUrl && supabaseAnonKey);

// Create a safe client or null
export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey, supabaseConfig)
  : null;

// Development warning (non-fatal)
if (!hasSupabaseConfig && __DEV__) {
  console.warn('⚠️ Supabase config missing. Auth features disabled.');
  console.warn('🔍 To fix: Rebuild dev client after adding env vars to .env');
  console.warn('📋 Required: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY');
}