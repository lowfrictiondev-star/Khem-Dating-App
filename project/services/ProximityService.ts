import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { privacyService } from './PrivacyService';
import { bluetoothService, BluetoothEncounter } from './BluetoothService';
import { PrivacySettings } from '@/types/User';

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
  averageDistance: number;
  lastEncounter: Date;
  score: number;
  frequencyScore: number;
  proximityScore: number;
  recencyScore: number;
  lastVenue?: VenueInfo;
  bluetoothScore?: number;
  gpsScore?: number;
  combinedScore?: number;
}

class ProximityService {
  private encounters: Map<string, ProximityEncounter[]> = new Map();
  private currentLocation: Location.LocationObject | null = null;
  private locationSubscription: Location.LocationSubscription | null = null;
  private isTracking = false;
  private venueCache: Map<string, VenueInfo> = new Map();
  private userPrivacySettings: PrivacySettings = privacyService.getDefaultPrivacySettings();
  private bluetoothScanInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Platform-agnostic constructor
  }

  setUserPrivacySettings(settings: PrivacySettings): void {
    this.userPrivacySettings = settings;
  }

  async initialize(): Promise<boolean> {
    try {
      if (Platform.OS === 'web') {
        console.log('Proximity service running in web mode (GPS only)');
        return true;
      }

      const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
      if (locationStatus !== 'granted') {
        console.warn('Location permission not granted');
        return false;
      }

      try {
        await Location.requestBackgroundPermissionsAsync();
      } catch (error) {
        console.log('Background location permission not available');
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
      if (Platform.OS === 'web') {
        // Mock venue for web
        const venue: VenueInfo = {
          name: 'Demo Location',
          category: 'Local Area',
          address: '123 Demo St',
          city: 'Demo City',
          state: 'Demo State',
        };
        this.venueCache.set(cacheKey, venue);
        return venue;
      }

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
    
    setTimeout(() => {
      this.generateDemoEncounters();
    }, 5000);
  }

  private async startLocationTracking(): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        // Mock location for web
        this.currentLocation = {
          coords: {
            latitude: 40.7128,
            longitude: -74.0060,
            altitude: null,
            accuracy: 10,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
          },
          timestamp: Date.now(),
        };
        this.processLocationUpdate(this.currentLocation);
        return;
      }

      this.locationSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 30000,
          distanceInterval: 10,
        },
        (location) => {
          this.currentLocation = location;
          this.processLocationUpdate(location);
        }
      );
    } catch (error) {
      console.error('Failed to start location tracking:', error);
    }
  }

  private async startBluetoothTracking(userId: string): Promise<void> {
    if (Platform.OS === 'web') return;

    try {
      await bluetoothService.startAdvertising(userId);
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
    this.simulateGPSEncounters(location);
    if (Platform.OS !== 'web') {
      this.processBluetoothEncounters(location);
    }
  }

  private async simulateGPSEncounters(location: Location.LocationObject): Promise<void> {
    const mockUserIds = ['1', '2', '3', '4', '5'];
    
    for (const userId of mockUserIds) {
      if (Math.random() < 0.15) {
        const encounterLat = location.coords.latitude + (Math.random() - 0.5) * 0.001;
        const encounterLng = location.coords.longitude + (Math.random() - 0.5) * 0.001;
        
        const venue = await this.reverseGeocode(encounterLat, encounterLng);
        
        if (this.userPrivacySettings.venueOnlyMatching && venue) {
          const venueValidation = await privacyService.validateVenue(encounterLat, encounterLng);
          if (!venueValidation.isPublicVenue) {
            continue;
          }
        }

        if (privacyService.isLocationInPrivateZone(
          encounterLat, 
          encounterLng, 
          this.userPrivacySettings.privateZones
        )) {
          continue;
        }
        
        const encounter: ProximityEncounter = {
          userId,
          timestamp: new Date(),
          location: {
            latitude: encounterLat,
            longitude: encounterLng,
          },
          distance: Math.random() * 100 + 10,
          duration: Math.random() * 300 + 60,
          method: 'gps',
          venue,
        };

        this.addEncounter(userId, encounter);
      }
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
            venue,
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

  private async generateDemoEncounters(): Promise<void> {
    const mockUserIds = ['1', '2', '3', '4', '5'];
    const now = new Date();
    
    const demoVenues: VenueInfo[] = [
      {
        name: 'Central Park',
        category: 'Outdoor & Recreation',
        address: '5th Ave',
        city: 'New York',
        state: 'NY',
      },
      {
        name: 'Blue Bottle Coffee',
        category: 'Coffee Shop',
        address: '160 Berry St',
        city: 'Brooklyn',
        state: 'NY',
      },
      {
        name: 'Equinox Gym',
        category: 'Fitness & Recreation',
        address: '897 Broadway',
        city: 'New York',
        state: 'NY',
      },
      {
        name: 'The High Line',
        category: 'Outdoor & Recreation',
        address: 'Gansevoort St',
        city: 'New York',
        state: 'NY',
      },
      {
        name: 'Whole Foods Market',
        category: 'Shopping',
        address: '95 E Houston St',
        city: 'New York',
        state: 'NY',
      },
    ];
    
    for (let userIndex = 0; userIndex < mockUserIds.length; userIndex++) {
      const userId = mockUserIds[userIndex];
      const encounterCount = Math.floor(Math.random() * 7) + 2;
      
      for (let i = 0; i < encounterCount; i++) {
        const hoursAgo = Math.random() * 168;
        const timestamp = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000);
        const venue = demoVenues[Math.floor(Math.random() * demoVenues.length)];
        const method = Platform.OS !== 'web' && Math.random() > 0.5 ? 'bluetooth' : 'gps';
        
        const encounter: ProximityEncounter = {
          userId,
          timestamp,
          location: {
            latitude: 40.7128 + (Math.random() - 0.5) * 0.01,
            longitude: -74.0060 + (Math.random() - 0.5) * 0.01,
          },
          distance: Math.random() * 150 + 5,
          duration: Math.random() * 600 + 30,
          method,
          signalStrength: method === 'bluetooth' ? Math.floor(Math.random() * 40) - 80 : undefined,
          venue,
          bluetoothData: method === 'bluetooth' ? {
            rssi: Math.floor(Math.random() * 40) - 80,
            deviceId: `demo_device_${userId}_${i}`,
            txPower: -59,
          } : undefined,
        };

        this.addEncounter(userId, encounter);
      }
    }

    if (Platform.OS !== 'web') {
      bluetoothService.generateDemoBluetoothEncounters();
    }
  }

  private addEncounter(userId: string, encounter: ProximityEncounter): void {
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
      
      const lastVenue = encounters
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0]?.venue;
      
      const gpsEncounters = encounters.filter(e => e.method === 'gps');
      const bluetoothEncounters = encounters.filter(e => e.method === 'bluetooth');
      
      const frequencyScore = this.calculateFrequencyScore(encounters);
      const proximityScore = this.calculateProximityScore(averageDistance);
      const recencyScore = this.calculateRecencyScore(lastEncounter);
      
      const gpsScore = this.calculateGPSScore(gpsEncounters);
      const bluetoothScore = this.calculateBluetoothScore(bluetoothEncounters);
      
      const combinedScore = (frequencyScore * 0.3) + (proximityScore * 0.3) + (recencyScore * 0.2) + (bluetoothScore * 0.2);
      
      const score = Math.min(combinedScore, 100);
      
      scores.push({
        userId,
        totalEncounters,
        totalDuration,
        averageDistance,
        lastEncounter,
        score,
        frequencyScore,
        proximityScore,
        recencyScore,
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
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const recentEncounters = encounters.filter(e => e.timestamp >= oneWeekAgo);
    
    return Math.min(recentEncounters.length / 10, 1) * 100;
  }

  private calculateProximityScore(averageDistance: number): number {
    if (averageDistance <= 20) return 100;
    if (averageDistance <= 50) return 80;
    if (averageDistance <= 100) return 60;
    if (averageDistance <= 200) return 40;
    return 20;
  }

  private calculateRecencyScore(lastEncounter: Date): number {
    const now = new Date();
    const hoursSinceLastEncounter = (now.getTime() - lastEncounter.getTime()) / (1000 * 60 * 60);
    
    if (hoursSinceLastEncounter <= 24) return 100;
    if (hoursSinceLastEncounter <= 72) return 80;
    if (hoursSinceLastEncounter <= 168) return 60;
    if (hoursSinceLastEncounter <= 720) return 40;
    return 20;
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
    
    if (this.locationSubscription) {
      this.locationSubscription.remove();
      this.locationSubscription = null;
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