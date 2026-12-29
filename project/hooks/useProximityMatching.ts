import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { proximityService, ProximityScore } from '@/services/ProximityService';
import { privacyService } from '@/services/PrivacyService';
import {
  datingPreferencesService,
  EnhancedProximityScore,
} from '@/services/DatingPreferencesService';
import { User } from '@/types/User';
import { useAuth } from '@/hooks/useAuth';

export interface ProximityMatch extends User {
  proximityScore: ProximityScore;
  matchReason: string;
  encounterMethod: 'gps' | 'bluetooth' | 'both';
  isDemo: boolean;
}

interface ProfilePhotoRow {
  id?: number;
  photo_url?: string;
  is_primary?: boolean;
  photo_order?: number;
}

function sanitizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  return cleaned.length > 0 && !cleaned.includes('@') ? cleaned : null;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  return cleaned.length > 0 && !cleaned.includes('@') ? cleaned : '';
}

function parseSafeDate(
  value: Date | string | null | undefined,
  fallback: Date
): Date {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? fallback : value;
  }
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return fallback;
}

function extractPhotoUrls(row: Record<string, any>): string[] {
  const rawPhotos: ProfilePhotoRow[] = Array.isArray(row.profile_photos)
    ? row.profile_photos
    : [];

  const sortedUrls = [...rawPhotos]
    .sort(
      (a, b) =>
        Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) ||
        (a.photo_order ?? 0) - (b.photo_order ?? 0) ||
        (a.id ?? 0) - (b.id ?? 0)
    )
    .map((photo) => photo.photo_url)
    .filter((url): url is string => Boolean(url));

  if (sortedUrls.length > 0) {
    return sortedUrls;
  }

  return Array.isArray(row.photos)
    ? row.photos
        .map((photo: string | ProfilePhotoRow) =>
          typeof photo === 'string' ? photo : photo?.photo_url
        )
        .filter((url: string | undefined): url is string => Boolean(url))
    : [];
}

function buildMatchReason(
  score: ProximityScore,
  enhanced?: EnhancedProximityScore
): string {
  if (enhanced) {
    if (enhanced.preferenceScore > 80) {
      return `High compatibility match (${enhanced.preferenceScore}% preference match)`;
    }
    if (enhanced.interestScore >= 15) {
      const sharedCount = Math.max(1, Math.round(enhanced.interestScore / 15));
      return `You share ${sharedCount} ${sharedCount === 1 ? 'interest' : 'interests'} in common`;
    }
  }

  if (score.sharedLocationCount > 1) {
    return 'You may share routines at public places';
  }
  if (score.recencyScore > 60) {
    return 'You may have crossed paths recently';
  }
  return 'You have some public-place activity in common';
}

export function useProximityMatching() {
  const { user } = useAuth();
  const isDemoMode: boolean = false;
  const [proximityMatches, setProximityMatches] = useState<ProximityMatch[]>([]);
  const [isTracking, setIsTracking] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [bluetoothStatus, setBluetoothStatus] = useState({
    isScanning: false,
    isAdvertising: false,
    activeDevices: 0,
  });

  const requestIdRef = useRef(0);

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

        if (Platform.OS !== 'web') {
          const status = proximityService.getBluetoothStatus();
          setBluetoothStatus(status);
        }
      }
    } catch (error) {
      console.error('Failed to initialize proximity tracking:', error);
    }
  }, [user?.id]);

  const updateProximityMatches = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    try {
      if (!user?.id) {
        if (requestId === requestIdRef.current) {
          setProximityMatches([]);
        }
        return;
      }

      await proximityService.syncEncountersFromSupabase(user.id);

      if (requestId !== requestIdRef.current) {
        return;
      }

      const scores = proximityService.calculateProximityScores();
      const qualifiedScores = scores.filter((score) => score.score > 30);

      if (qualifiedScores.length === 0) {
        if (requestId === requestIdRef.current) {
          setProximityMatches([]);
          if (Platform.OS !== 'web') {
            setBluetoothStatus(proximityService.getBluetoothStatus());
          }
        }
        return;
      }

      const profileMap = new Map<string, User>();
      const enhancedMap = new Map<string, EnhancedProximityScore>();
      const otherIds = Array.from(new Set(qualifiedScores.map((s) => s.userId)));

      const [profilesResult, enhancedResult] = await Promise.all([
        supabase
          ? supabase
              .from('profiles')
              .select('*, profile_photos(*)')
              .in('id', otherIds)
          : Promise.resolve({ data: null, error: null }),
        datingPreferencesService.getEnhancedProximityScores(user.id),
      ]);

      if (requestId !== requestIdRef.current) {
        return;
      }

      if (profilesResult.error) {
        console.error(
          'Failed to load match profiles from Supabase:',
          profilesResult.error.message
        );
      } else {
        for (const row of profilesResult.data ?? []) {
          const profileRow = row as Record<string, any>;
          const cleanName =
            sanitizeName(profileRow.name) ||
            sanitizeName(profileRow.full_name) ||
            sanitizeName(profileRow.display_name);

          const mappedUser = {
            ...profileRow,
            id: profileRow.id,
            username: sanitizeUsername(profileRow.username),
            name: cleanName,
            age: typeof profileRow.age === 'number' ? profileRow.age : 0,
            bio: profileRow.bio || '',
            photos: extractPhotoUrls(profileRow),
            interests: Array.isArray(profileRow.interests)
              ? profileRow.interests
              : [],
            location: profileRow.location_name || profileRow.location || '',
          } as unknown as User;

          profileMap.set(profileRow.id, mappedUser);
        }
      }

      if (enhancedResult.error) {
        console.error(
          'Failed to load enhanced proximity scores:',
          enhancedResult.error.message
        );
      } else {
        for (const enhanced of enhancedResult.scores) {
          enhancedMap.set(enhanced.userId, enhanced);
        }
      }

      const now = new Date();
      const matches: ProximityMatch[] = qualifiedScores
        .map((score) => {
          const matchedUser = profileMap.get(score.userId);
          if (!matchedUser) return null;

          const enhanced = enhancedMap.get(score.userId);
          if (enhanced && !enhanced.isCompatible) {
            return null;
          }

          let encounterMethod: 'gps' | 'bluetooth' | 'both' = 'gps';
          if (
            score.bluetoothScore &&
            score.bluetoothScore > 0 &&
            score.gpsScore &&
            score.gpsScore > 0
          ) {
            encounterMethod = 'both';
          } else if (score.bluetoothScore && score.bluetoothScore > 0) {
            encounterMethod = 'bluetooth';
          }

          const baseLastEncounter = parseSafeDate(score.lastEncounter, now);
          const enrichedScore: ProximityScore = enhanced
            ? {
                ...score,
                score: enhanced.totalScore,
                proximityScore: enhanced.proximityScore,
                totalEncounters:
                  enhanced.totalEncounters > 0
                    ? enhanced.totalEncounters
                    : score.totalEncounters,
                averageDistance:
                  enhanced.averageDistance >= 0
                    ? enhanced.averageDistance
                    : score.averageDistance,
                lastEncounter: parseSafeDate(
                  enhanced.lastEncounter,
                  baseLastEncounter
                ),
              }
            : {
                ...score,
                lastEncounter: baseLastEncounter,
              };

          return {
            ...matchedUser,
            proximityScore: enrichedScore,
            matchReason: buildMatchReason(enrichedScore, enhanced),
            encounterMethod,
            isDemo: isDemoMode,
          };
        })
        .filter((item): item is ProximityMatch => item !== null)
        .sort((a, b) => b.proximityScore.score - a.proximityScore.score);

      setProximityMatches(matches);

      if (Platform.OS !== 'web') {
        const status = proximityService.getBluetoothStatus();
        setBluetoothStatus(status);
      }
    } catch (error) {
      console.error('Failed to update proximity matches:', error);
    }
  }, [isDemoMode, user?.id]);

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

      await updateProximityMatches();
    };

    loadMatches().catch((error) => {
      console.error('Failed to load proximity match data:', error);
    });

    // Update matches every 2 minutes
    const interval = setInterval(() => {
      updateProximityMatches();
    }, 120000);

    return () => {
      isMounted = false;
      requestIdRef.current += 1;
      clearInterval(interval);
    };
  }, [user?.id, updateProximityMatches]);

  // Initial update after 10 seconds to allow some data collection
  useEffect(() => {
    const timeout = setTimeout(() => {
      updateProximityMatches();
    }, 10000);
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
