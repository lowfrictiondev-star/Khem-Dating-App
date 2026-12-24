import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import { proximityService, ProximityScore } from '@/services/ProximityService';
import { bluetoothService } from '@/services/BluetoothService';
import { User } from '@/types/User';
import { mockUsers } from '@/data/mockUsers';

export interface ProximityMatch extends User {
  proximityScore: ProximityScore;
  matchReason: string;
  encounterMethod: 'gps' | 'bluetooth' | 'both';
}

export function useProximityMatching() {
  const [proximityMatches, setProximityMatches] = useState<ProximityMatch[]>([]);
  const [isTracking, setIsTracking] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [bluetoothStatus, setBluetoothStatus] = useState({
    isScanning: false,
    isAdvertising: false,
    activeDevices: 0,
  });

  const initializeProximityTracking = useCallback(async () => {
    try {
      const initialized = await proximityService.initialize();
      setPermissionsGranted(initialized);
      
      if (initialized) {
        await proximityService.startProximityTracking('current-user-id');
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
  }, []);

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

        // Generate match reason based on encounter method and data
        if (score.lastVenue) {
          const venue = score.lastVenue;
          if (encounterMethod === 'bluetooth') {
            matchReason = `Strong Bluetooth signal detected at ${venue.name} - you were very close!`;
          } else if (encounterMethod === 'both') {
            matchReason = `Multiple encounters at ${venue.name} via GPS and Bluetooth`;
          } else if (score.totalEncounters >= 5) {
            matchReason = `You've both been to ${venue.name} ${score.totalEncounters} times`;
          } else if (score.averageDistance < 50) {
            matchReason = `You were very close at ${venue.name} (${Math.round(score.averageDistance)}m away)`;
          } else {
            matchReason = `You both love ${venue.category.toLowerCase()} - met at ${venue.name}`;
          }
        } else {
          // Fallback to original logic
          if (encounterMethod === 'bluetooth') {
            matchReason = `Strong Bluetooth connection detected - you were very close recently`;
          } else if (encounterMethod === 'both') {
            matchReason = `Multiple proximity encounters via GPS and Bluetooth`;
          } else if (score.totalEncounters >= 5) {
            matchReason = `You've crossed paths ${score.totalEncounters} times`;
          } else if (score.averageDistance < 50) {
            matchReason = `You were very close recently (${Math.round(score.averageDistance)}m away)`;
          } else if (score.recencyScore > 80) {
            matchReason = 'You were in the same area recently';
          } else {
            matchReason = 'You frequent similar places';
          }
        }

        return {
          ...user,
          proximityScore: score,
          matchReason,
          encounterMethod,
        };
      })
      .filter(Boolean) as ProximityMatch[];

    setProximityMatches(matches);
    
    // Update Bluetooth status
    if (Platform.OS !== 'web') {
      const status = proximityService.getBluetoothStatus();
      setBluetoothStatus(status);
    }
  }, []);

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
    initializeProximityTracking();

    // Update matches every 2 minutes
    const interval = setInterval(updateProximityMatches, 120000);

    return () => {
      clearInterval(interval);
      stopProximityTracking();
    };
  }, [initializeProximityTracking, updateProximityMatches, stopProximityTracking]);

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
    updateProximityMatches,
    initializeProximityTracking,
    stopProximityTracking,
  };
}