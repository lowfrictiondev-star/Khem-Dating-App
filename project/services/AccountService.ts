import { supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

interface DeleteAccountResult {
  success: boolean;
  error: string | null;
}

class AccountService {
  async deleteAccount(): Promise<DeleteAccountResult> {
    if (!supabase) {
      console.error('AccountService: Supabase client not configured');
      return { success: false, error: 'Database not configured' };
    }

    try {
      console.log('AccountService: Starting account deletion process');

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !session) {
        console.error('AccountService: No active session', sessionError?.message);
        return { success: false, error: 'You must be logged in to delete your account' };
      }

      const userId = session.user.id;
      console.log('AccountService: Deleting account for user:', userId);

      console.log('AccountService: Calling delete-account edge function');
      const { data, error: functionError } = await supabase.functions.invoke('delete-account', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (functionError) {
        console.error('AccountService: Edge function error:', functionError.message);
        return { success: false, error: functionError.message || 'Failed to delete account' };
      }

      if (data?.error) {
        console.error('AccountService: Edge function returned error:', data.error);
        return { success: false, error: data.error };
      }

      console.log('AccountService: Edge function completed successfully');

      console.log('AccountService: Signing out user');
      await supabase.auth.signOut();

      console.log('AccountService: Clearing local storage');
      await AsyncStorage.removeItem('khem-auth-token');

      console.log('AccountService: Account deletion completed successfully');
      return { success: true, error: null };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      console.error('AccountService: Unexpected error during account deletion:', errorMessage);
      return { success: false, error: errorMessage };
    }
  }
}

export const accountService = new AccountService();
