import { supabase } from '@/lib/supabase';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { privacyService } from './PrivacyService';
import { bluetoothService } from './BluetoothService';
import { PrivacySettings } from '@/types/User';


const BACKGROUND_LOCATION_TASK = 'KHEM_BACKGROUND_LOCATION_TASK';

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error('Background location task error:', error);
    return;
  }

  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const latest = locations[locations.length - 1];
    if (!latest || !supabase) return;

    const { latitude, longitude } = latest.coords;
    console.log('Background GPS live:', latitude, longitude);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return;

      const { data: count, error: rpcError } = await supabase.rpc('record_gps_proximity', {
        p_lat: latitude,
        p_lng: longitude,
        p_radius_meters: 100,
      });

      if (rpcError) {
        console.error('Failed to record GPS proximity:', rpcError.message);
      } else if (count && count > 0) {
        console.log(`Recorded ${count} new GPS encounter(s)`);
      }
    } catch (err) {
      console.error('Background proximity sync error:', err);
    }
  }
});



export interface VenueInfo {
  name: string;
  category: string;
  address: string;
  city: string;
  state: string;
  placeId?: string;
  types?: string[];
}

export interface ProximityEncounter {
  userId: string;
  source?: 'demo' | 'live';
  timestamp: Date;
  location: {
    latitude: number;
    longitude: number;
  };
  distance: number;
  duration: number;
  method: 'gps' | 'bluetooth' | 'both';
  signalStrength?: number;
  venue?: VenueInfo;
  bluetoothData?: {
    rssi: number;
    deviceId: string;
    txPower?: number;
  };
}

export interface ProximityScore {
  userId: string;
  totalEncounters: number;
  totalDuration: number;
  lastEncounterDuration: number;
  averageDistance: number;
  lastEncounter: Date;
  score: number;
  frequencyScore: number;
  proximityScore: number;
  durationScore: number;
  recencyScore: number;
  sharedLocationScore: number;
  sharedLocationCount: number;
  sharedLocations: SharedLocationEvidence[];
  compatibilityScore: number;
  lastVenue?: VenueInfo;
  bluetoothScore?: number;
  gpsScore?: number;
  combinedScore?: number;
}

export interface SharedLocationEvidence {
  venueId: string;
  visitCount: number;
  venue: VenueInfo;
}

class ProximityService {
  private encounters: Map<string, ProximityEncounter[]> = new Map();
  private sharedLocationEvidence: Map<string, SharedLocationEvidence[]> = new Map();
  private compatibilityScores: Map<string, number> = new Map();
  private currentLocation: Location.LocationObject | null = null;
  private locationSubscription: Location.LocationSubscription | null = null;
  private isTracking = false;
  private venueCache: Map<string, VenueInfo> = new Map();
  private userPrivacySettings: PrivacySettings = privacyService.getDefaultPrivacySettings();
  private bluetoothScanInterval: ReturnType<typeof setInterval> | null = null;

  setUserPrivacySettings(settings: PrivacySettings): void {
    this.userPrivacySettings = settings;
    privacyService.setActivePrivacySettings(settings);
  }

  async initialize(): Promise<boolean> {
    try {
      if (Platform.OS === 'web') {
        console.log('Proximity tracking is disabled on web');
        return false;
      }

      const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
      if (locationStatus !== 'granted') {
        console.warn('Location permission not granted');
        return false;
      }

      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus !== 'granted') {
        console.warn('Background location permission not granted');
        return false;
      }

      const bluetoothInitialized = await bluetoothService.initialize();
      if (bluetoothInitialized) {
        console.log('Bluetooth proximity service initialized');
      } else {
        console.log('Bluetooth not available, using GPS-only proximity');
      }

      return true;
    } catch (error) {
      console.error('Failed to initialize proximity service:', error);
      return false;
    }
  }

  private async reverseGeocode(latitude: number, longitude: number): Promise<VenueInfo | null> {
    const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    
    if (this.venueCache.has(cacheKey)) {
      return this.venueCache.get(cacheKey)!;
    }

    try {
      if (Platform.OS === 'web') return null;

      const results = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (results.length > 0) {
        const result = results[0];
        
        const venue: VenueInfo = {
          name: this.generateVenueName(result),
          category: this.categorizeVenue(result),
          address: `${result.streetNumber || ''} ${result.street || ''}`.trim(),
          city: result.city || 'Unknown City',
          state: result.region || 'Unknown State',
        };

        this.venueCache.set(cacheKey, venue);
        return venue;
      }
    } catch (error) {
      console.error('Reverse geocoding failed:', error);
    }

    return null;
  }

  private generateVenueName(geocodeResult: Location.LocationGeocodedAddress): string {
    if (geocodeResult.name) {
      return geocodeResult.name;
    }
    
    if (geocodeResult.street) {
      return `${geocodeResult.street}${geocodeResult.streetNumber ? ` ${geocodeResult.streetNumber}` : ''}`;
    }
    
    if (geocodeResult.district) {
      return geocodeResult.district;
    }
    
    return geocodeResult.city || 'Unknown Location';
  }

  private categorizeVenue(geocodeResult: Location.LocationGeocodedAddress): string {
    const name = geocodeResult.name?.toLowerCase() || '';
    const street = geocodeResult.street?.toLowerCase() || '';
    
    if (name.includes('gym') || name.includes('fitness') || name.includes('yoga')) {
      return 'Fitness & Recreation';
    }
    if (name.includes('coffee') || name.includes('cafe') || name.includes('starbucks')) {
      return 'Coffee Shop';
    }
    if (name.includes('restaurant') || name.includes('bar') || name.includes('grill')) {
      return 'Restaurant & Dining';
    }
    if (name.includes('mall') || name.includes('shop') || name.includes('store')) {
      return 'Shopping';
    }
    if (name.includes('park') || name.includes('beach') || name.includes('trail')) {
      return 'Outdoor & Recreation';
    }
    if (name.includes('university') || name.includes('college') || name.includes('school')) {
      return 'Education';
    }
    if (name.includes('hospital') || name.includes('clinic') || name.includes('medical')) {
      return 'Healthcare';
    }
    if (street.includes('main') || street.includes('downtown')) {
      return 'Downtown Area';
    }
    
    return 'Local Area';
  }

  async startProximityTracking(userId: string): Promise<void> {
    if (this.isTracking) return;
    
    this.isTracking = true;
    await this.startLocationTracking();
    
    if (Platform.OS !== 'web') {
      await this.startBluetoothTracking(userId);
    }
    
  }

    private async startLocationTracking(): Promise<void> {
    try {
      if (Platform.OS === 'web') return;

      const isRegistered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_LOCATION_TASK
      );

      if (!isRegistered) {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30000, // 30 seconds
          distanceInterval: 10, // 10 meters
          foregroundService: {
            notificationTitle: 'Khem Nearby Matching Active',
            notificationBody: 'Detecting nearby matches in the background.',
          },
        });
      }
    } catch (error) {
      console.error('Failed to start background location tracking:', error);
    }
  }


    private async startBluetoothTracking(userId: string): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      await bluetoothService.startAdvertising(userId); // <-- add this line
      await bluetoothService.startScanning(userId);
      
      this.bluetoothScanInterval = setInterval(async () => {
        if (this.isTracking) {
          await bluetoothService.startScanning(userId);
        }
      }, 120000);
      
      console.log('Bluetooth proximity tracking started');
    } catch (error) {
      console.error('Failed to start Bluetooth tracking:', error);
    }
  }


  private processLocationUpdate(location: Location.LocationObject): void {
  console.log('GPS live:', location.coords.latitude, location.coords.longitude);

  if (Platform.OS !== 'web') {
    this.processBluetoothEncounters(location);
  }
}


  private async processBluetoothEncounters(location: Location.LocationObject): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      const allBluetoothEncounters = bluetoothService.getAllEncounters();
      
      for (const [userId, bluetoothEncounters] of allBluetoothEncounters) {
        const recentEncounters = bluetoothEncounters.filter(
          e => e.timestamp.getTime() > Date.now() - 5 * 60 * 1000
        );

        for (const btEncounter of recentEncounters) {
          const venue = await this.reverseGeocode(
            location.coords.latitude,
            location.coords.longitude
          );

          const encounter: ProximityEncounter = {
            userId,
            timestamp: btEncounter.timestamp,
            location: {
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
            },
            distance: btEncounter.distance,
            duration: btEncounter.duration,
            method: 'bluetooth',
            signalStrength: btEncounter.rssi,
            venue: venue || undefined,
            bluetoothData: {
              rssi: btEncounter.rssi,
              deviceId: btEncounter.deviceId,
              txPower: btEncounter.txPower,
            },
          };

          this.addEncounter(userId, encounter);
        }
      }
    } catch (error) {
      console.error('Failed to process Bluetooth encounters:', error);
    }
  }

  private generateDemoEncounters(): void {
    const now = new Date();
    const venues: VenueInfo[] = [
      { name: 'Blue Bottle Coffee', category: 'Coffee Shop', address: '160 Berry St', city: 'Brooklyn', state: 'NY', placeId: 'demo-blue-bottle' },
      { name: 'Equinox Gym', category: 'Fitness & Recreation', address: '897 Broadway', city: 'New York', state: 'NY', placeId: 'demo-equinox' },
      { name: 'The High Line', category: 'Outdoor & Recreation', address: 'Gansevoort St', city: 'New York', state: 'NY', placeId: 'demo-high-line' },
    ];
    const sampleEncounters = [
      { userId: '1', daysAgo: 0.2, distance: 9, duration: 540, venueIndex: 0 },
      { userId: '1', daysAgo: 3, distance: 14, duration: 420, venueIndex: 0 },
      { userId: '1', daysAgo: 6, distance: 22, duration: 300, venueIndex: 1 },
      { userId: '2', daysAgo: 0.05, distance: 48, duration: 90, venueIndex: 2 },
      { userId: '2', daysAgo: 8, distance: 31, duration: 180, venueIndex: 1 },
      { userId: '3', daysAgo: 18, distance: 75, duration: 60, venueIndex: 0 },
    ];

    this.encounters.clear();
    this.sharedLocationEvidence.clear();
    this.compatibilityScores.clear();

    for (const sample of sampleEncounters) {
      const venue = venues[sample.venueIndex];
      this.addEncounter(sample.userId, {
        userId: sample.userId,
        source: 'demo',
        timestamp: new Date(now.getTime() - sample.daysAgo * 24 * 60 * 60 * 1000),
        location: { latitude: 40.7128, longitude: -74.0060 },
        distance: sample.distance,
        duration: sample.duration,
        method: 'gps',
        venue,
      });
    }

    this.setSharedLocationEvidence('1', [
      { venueId: 'demo-blue-bottle', visitCount: 3, venue: venues[0] },
      { venueId: 'demo-equinox', visitCount: 2, venue: venues[1] },
    ]);
    this.setSharedLocationEvidence('2', [
      { venueId: 'demo-equinox', visitCount: 1, venue: venues[1] },
      { venueId: 'demo-high-line', visitCount: 1, venue: venues[2] },
    ]);
    this.setSharedLocationEvidence('3', [
      { venueId: 'demo-blue-bottle', visitCount: 2, venue: venues[0] },
    ]);
    this.setCompatibilityScore('1', 78);
    this.setCompatibilityScore('2', 62);
    this.setCompatibilityScore('3', 70);
  }

  private addEncounter(userId: string, encounter: ProximityEncounter): void {
    if (encounter.source !== 'demo' && privacyService.isLocationInPrivateZone(
      encounter.location.latitude,
      encounter.location.longitude,
      this.userPrivacySettings.privateZones
    )) {
      return;
    }

    const userEncounters = this.encounters.get(userId) || [];
    userEncounters.push(encounter);
    
    if (userEncounters.length > 50) {
      userEncounters.splice(0, userEncounters.length - 50);
    }
    
    this.encounters.set(userId, userEncounters);
  }

  calculateProximityScores(): ProximityScore[] {
    const scores: ProximityScore[] = [];
    
    this.encounters.forEach((encounters, userId) => {
      if (encounters.length === 0) return;

      const totalEncounters = encounters.length;
      const totalDuration = encounters.reduce((sum, e) => sum + e.duration, 0);
      const averageDistance = encounters.reduce((sum, e) => sum + e.distance, 0) / encounters.length;
      const lastEncounter = new Date(Math.max(...encounters.map(e => e.timestamp.getTime())));
      const latestEncounter = encounters.reduce((latest, encounter) =>
        encounter.timestamp > latest.timestamp ? encounter : latest
      );
      const lastVenue = latestEncounter.venue;
      
      const gpsEncounters = encounters.filter(e => e.method === 'gps');
      const bluetoothEncounters = encounters.filter(e => e.method === 'bluetooth');
      
      const frequencyScore = this.calculateFrequencyScore(encounters);
      const proximityScore = this.calculateProximityScore(averageDistance);
      const recencyScore = this.calculateRecencyScore(lastEncounter);
      const durationScore = Math.min(totalDuration / (30 * 60), 1) * 100;
      const sharedLocations = this.sharedLocationEvidence.get(userId) || [];
      const sharedLocationScore = this.calculateSharedLocationScore(sharedLocations);
      const compatibilityScore = this.compatibilityScores.get(userId) ?? 50;
      const gpsScore = this.calculateGPSScore(gpsEncounters);
      const bluetoothScore = this.calculateBluetoothScore(bluetoothEncounters);
      const combinedScore =
        proximityScore * 0.30 +
        durationScore * 0.25 +
        recencyScore * 0.10 +
        frequencyScore * 0.15 +
        sharedLocationScore * 0.10 +
        compatibilityScore * 0.10;
      
      scores.push({
        userId,
        totalEncounters,
        totalDuration,
        lastEncounterDuration: latestEncounter.duration,
        averageDistance,
        lastEncounter,
        score: combinedScore,
        frequencyScore,
        proximityScore,
        durationScore,
        recencyScore,
        sharedLocationScore,
        sharedLocationCount: new Set(sharedLocations.map(location => location.venueId)).size,
        sharedLocations,
        compatibilityScore,
        lastVenue,
        bluetoothScore,
        gpsScore,
        combinedScore,
      });
    });

    return scores.sort((a, b) => b.score - a.score);
  }

  private calculateFrequencyScore(encounters: ProximityEncounter[]): number {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const distinctVisitDays = new Set(
      encounters
        .filter(encounter => encounter.timestamp >= thirtyDaysAgo)
        .map(encounter => encounter.timestamp.toISOString().slice(0, 10))
    );

    return Math.min(distinctVisitDays.size / 4, 1) * 100;
  }

    async syncEncountersFromSupabase(currentUserId: string): Promise<number> {
    if (!supabase || !currentUserId) return 0;

    const { data, error } = await supabase
      .from('proximity_encounters')
      .select(
        'profile1_id, profile2_id, latitude, longitude, distance, duration, encounter_method, signal_strength, created_at'
      )
      .or(`profile1_id.eq.${currentUserId},profile2_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      console.error('Failed to load proximity encounters from Supabase:', error.message);
      return 0;
    }

    // Clear previously synced live encounters so refreshes don't duplicate rows
    for (const [key, list] of this.encounters.entries()) {
      const remaining = list.filter((e) => e.source !== 'live');
      if (remaining.length > 0) {
        this.encounters.set(key, remaining);
      } else {
        this.encounters.delete(key);
      }
    }

    let loaded = 0;
    for (const row of data ?? []) {
      const otherUserId =
        row.profile1_id === currentUserId ? row.profile2_id : row.profile1_id;
      if (!otherUserId || otherUserId === currentUserId) continue;

      const method: 'gps' | 'bluetooth' | 'both' =
        row.encounter_method === 'bluetooth'
          ? 'bluetooth'
          : row.encounter_method === 'both'
            ? 'both'
            : 'gps';

      const encounter: ProximityEncounter = {
        userId: otherUserId,
        source: 'live',
        timestamp: new Date(row.created_at),
        location: {
          latitude: row.latitude ?? 0,
          longitude: row.longitude ?? 0,
        },
        distance: row.distance ?? 0,
        duration: row.duration ?? 30,
        method,
        signalStrength: row.signal_strength ?? undefined,
        bluetoothData:
          method === 'bluetooth' && row.signal_strength != null
            ? {
                rssi: row.signal_strength,
                deviceId: 'supabase-ble',
              }
            : undefined,
      };

      this.addEncounter(otherUserId, encounter);
      loaded += 1;
    }

    return loaded;
  }


  private calculateProximityScore(averageDistance: number): number {
    return Math.max(0, 100 - (averageDistance / 150) * 100);
  }

  private calculateRecencyScore(lastEncounter: Date): number {
    const now = new Date();
    const daysSinceLastEncounter = Math.max(0, (now.getTime() - lastEncounter.getTime()) / (1000 * 60 * 60 * 24));

    return 100 * Math.exp(-daysSinceLastEncounter / 14);
  }

  private calculateSharedLocationScore(evidence: SharedLocationEvidence[]): number {
    const distinctLocations = new Set(evidence.map(location => location.venueId)).size;
    const repeatedVisits = evidence.reduce((total, location) => total + Math.max(0, location.visitCount - 1), 0);

    return Math.min(distinctLocations / 3, 1) * 70 + Math.min(repeatedVisits / 6, 1) * 30;
  }

  setSharedLocationEvidence(userId: string, evidence: SharedLocationEvidence[]): void {
    this.sharedLocationEvidence.set(userId, evidence);
  }

  setCompatibilityScore(userId: string, score: number): void {
    this.compatibilityScores.set(userId, Math.max(0, Math.min(score, 100)));
  }

  private calculateGPSScore(gpsEncounters: ProximityEncounter[]): number {
    if (gpsEncounters.length === 0) return 0;
    
    const avgDistance = gpsEncounters.reduce((sum, e) => sum + e.distance, 0) / gpsEncounters.length;
    const totalDuration = gpsEncounters.reduce((sum, e) => sum + e.duration, 0);
    
    let score = 0;
    
    if (avgDistance <= 50) score += 30;
    else if (avgDistance <= 100) score += 20;
    else score += 10;
    
    if (totalDuration >= 300) score += 20;
    else if (totalDuration >= 120) score += 15;
    else score += 10;
    
    return Math.min(score, 50);
  }

  private calculateBluetoothScore(bluetoothEncounters: ProximityEncounter[]): number {
    if (bluetoothEncounters.length === 0) return 0;
    
    const bluetoothData = bluetoothEncounters
      .filter(e => e.bluetoothData)
      .map(e => e.bluetoothData!);
    
    if (bluetoothData.length === 0) return 0;
    
    const avgRSSI = bluetoothData.reduce((sum, d) => sum + d.rssi, 0) / bluetoothData.length;
    const totalDuration = bluetoothEncounters.reduce((sum, e) => sum + e.duration, 0);
    
    let score = 0;
    
    if (avgRSSI > -50) score += 40;
    else if (avgRSSI > -70) score += 30;
    else if (avgRSSI > -85) score += 20;
    else score += 10;
    
    if (totalDuration >= 300) score += 30;
    else if (totalDuration >= 120) score += 20;
    else score += 10;
    
    if (bluetoothEncounters.length >= 5) score += 20;
    else if (bluetoothEncounters.length >= 2) score += 10;
    
    return Math.min(score, 100);
  }

  getEncountersForUser(userId: string): ProximityEncounter[] {
    return this.encounters.get(userId) || [];
  }

  async stopProximityTracking(): Promise<void> {
    this.isTracking = false;
    
        if (Platform.OS !== 'web') {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_LOCATION_TASK
      );
      if (isRegistered) {
        await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
      }
    }

    
    if (Platform.OS !== 'web') {
      bluetoothService.stopScanning();
      bluetoothService.stopAdvertising();
    }
    
    if (this.bluetoothScanInterval) {
      clearInterval(this.bluetoothScanInterval);
      this.bluetoothScanInterval = null;
    }
  }

  generateTestEncounters(): void {
    this.generateDemoEncounters();
  }

  getBluetoothStatus(): {
    isScanning: boolean;
    isAdvertising: boolean;
    activeDevices: number;
  } {
    if (Platform.OS === 'web') {
      return { isScanning: false, isAdvertising: false, activeDevices: 0 };
    }
    
    return {
      isScanning: bluetoothService.isCurrentlyScanning(),
      isAdvertising: bluetoothService.isCurrentlyAdvertising(),
      activeDevices: bluetoothService.getActiveDevices().length,
    };
  }
}

export const proximityService = new ProximityService();