import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import { proximityService, ProximityScore } from '@/services/ProximityService';
import { privacyService } from '@/services/PrivacyService';
import { User } from '@/types/User';
import { mockUsers } from '@/data/mockUsers';
import { useAuth } from '@/hooks/useAuth';

export interface ProximityMatch extends User {
  proximityScore: ProximityScore;
  matchReason: string;
  encounterMethod: 'gps' | 'bluetooth' | 'both';
  isDemo: boolean;
}

export function useProximityMatching() {
  const { user } = useAuth();
  const isDemoMode = __DEV__ && Platform.OS !== 'web';
  const [proximityMatches, setProximityMatches] = useState<ProximityMatch[]>([]);
  const [isTracking, setIsTracking] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [bluetoothStatus, setBluetoothStatus] = useState({
    isScanning: false,
    isAdvertising: false,
    activeDevices: 0,
  });

  const initializeProximityTracking = useCallback(async () => {
    if (!user?.id) {
      return;
    }

    try {
      const settings = await privacyService.loadUserPrivacySettings(user.id);
      proximityService.setUserPrivacySettings(settings);
      const initialized = await proximityService.initialize();
      setPermissionsGranted(initialized);
      
      if (initialized) {
        await proximityService.startProximityTracking(user.id);
        setIsTracking(true);
        
        // Update Bluetooth status
        if (Platform.OS !== 'web') {
          const status = proximityService.getBluetoothStatus();
          setBluetoothStatus(status);
        }
      }
    } catch (error) {
      console.error('Failed to initialize proximity tracking:', error);
    }
  }, [user?.id]);

  const updateProximityMatches = useCallback(() => {
    const scores = proximityService.calculateProximityScores();
    
    const matches: ProximityMatch[] = scores
      .filter(score => score.score > 30) // Only show matches with decent scores
      .map(score => {
        const user = mockUsers.find(u => u.id === score.userId);
        if (!user) return null;

        let matchReason = '';
        let encounterMethod: 'gps' | 'bluetooth' | 'both' = 'gps';

        // Determine encounter method
        if (score.bluetoothScore && score.bluetoothScore > 0 && score.gpsScore && score.gpsScore > 0) {
          encounterMethod = 'both';
        } else if (score.bluetoothScore && score.bluetoothScore > 0) {
          encounterMethod = 'bluetooth';
        } else {
          encounterMethod = 'gps';
        }

        matchReason = score.sharedLocationCount > 1
          ? 'You may share routines at public places'
          : score.recencyScore > 60
            ? 'You may have crossed paths recently'
            : 'You have some public-place activity in common';

        return {
          ...user,
          proximityScore: score,
          matchReason,
          encounterMethod,
          isDemo: isDemoMode,
        };
      })
      .filter(Boolean) as ProximityMatch[];

    setProximityMatches(matches);
    
    // Update Bluetooth status
    if (Platform.OS !== 'web') {
      const status = proximityService.getBluetoothStatus();
      setBluetoothStatus(status);
    }
  }, [isDemoMode]);

  const stopProximityTracking = useCallback(async () => {
    await proximityService.stopProximityTracking();
    setIsTracking(false);
    setBluetoothStatus({
      isScanning: false,
      isAdvertising: false,
      activeDevices: 0,
    });
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadMatches = async () => {
      if (user?.id) {
        const settings = await privacyService.loadUserPrivacySettings(user.id);
        if (!isMounted) return;
        proximityService.setUserPrivacySettings(settings);
      }

      if (isDemoMode) {
        proximityService.generateTestEncounters();
      }
      updateProximityMatches();
    };

    loadMatches().catch(error => {
      console.error('Failed to load proximity match data:', error);
    });

    // Update matches every 2 minutes
    const interval = setInterval(updateProximityMatches, 120000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isDemoMode, user?.id, updateProximityMatches]);

  // Initial update after 10 seconds to allow some data collection
  useEffect(() => {
    const timeout = setTimeout(updateProximityMatches, 10000);
    return () => clearTimeout(timeout);
  }, [updateProximityMatches]);

  // Update Bluetooth status every 30 seconds
  useEffect(() => {
    if (Platform.OS === 'web') return;
    
    const statusInterval = setInterval(() => {
      if (isTracking) {
        const status = proximityService.getBluetoothStatus();
        setBluetoothStatus(status);
      }
    }, 30000);

    return () => clearInterval(statusInterval);
  }, [isTracking]);

  return {
    proximityMatches,
    isTracking,
    permissionsGranted,
    bluetoothStatus,
    isDemoMode,
    updateProximityMatches,
    initializeProximityTracking,
    stopProximityTracking,
  };
}