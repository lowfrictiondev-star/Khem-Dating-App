import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { PrivateZone, PrivacySettings } from '@/types/User';

export interface VenueValidation {
  isPublicVenue: boolean;
  venueName?: string;
  venueType?: string;
  confidence: number;
}

class PrivacyService {
  private defaultPrivacySettings: PrivacySettings = {
    venueOnlyMatching: true,
    privateZones: [],
    showInstagram: true,
    allowNotifications: true,
  };

  getDefaultPrivacySettings(): PrivacySettings {
    return {
      ...this.defaultPrivacySettings,
      privateZones: [],
    };
  }

  async loadUserPrivacySettings(profileId: string): Promise<PrivacySettings> {
    if (Platform.OS === 'web') {
      return this.getDefaultPrivacySettings();
    }

    const storedSettings = await SecureStore.getItemAsync(this.getStorageKey(profileId));
    if (!storedSettings) {
      return this.getDefaultPrivacySettings();
    }

    const parsed: unknown = JSON.parse(storedSettings);
    if (!this.isPrivacySettings(parsed)) {
      throw new Error('Stored privacy settings have an invalid format');
    }

    return parsed;
  }

  async saveUserPrivacySettings(profileId: string, settings: PrivacySettings): Promise<void> {
    if (Platform.OS === 'web') {
      throw new Error('Secure privacy settings storage is unavailable on web');
    }

    await SecureStore.setItemAsync(this.getStorageKey(profileId), JSON.stringify(settings));
    this.setActivePrivacySettings(settings);
  }

  setActivePrivacySettings(settings: PrivacySettings): void {
    this.activePrivacySettings = settings;
  }

  getActivePrivacySettings(): PrivacySettings {
    return this.activePrivacySettings;
  }

  private activePrivacySettings: PrivacySettings = this.getDefaultPrivacySettings();

    private getStorageKey(profileId: string): string {
    const safeId = profileId.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `khem-privacy_${safeId || 'default'}`;
  }


  private isPrivacySettings(value: unknown): value is PrivacySettings {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const settings = value as Partial<PrivacySettings>;
    return typeof settings.venueOnlyMatching === 'boolean' &&
      Array.isArray(settings.privateZones) &&
      typeof settings.showInstagram === 'boolean' &&
      typeof settings.allowNotifications === 'boolean' &&
      settings.privateZones.every(zone =>
        !!zone &&
        typeof zone === 'object' &&
        typeof zone.id === 'string' &&
        typeof zone.name === 'string' &&
        typeof zone.latitude === 'number' &&
        typeof zone.longitude === 'number' &&
        typeof zone.radius === 'number' &&
        (zone.type === 'home' || zone.type === 'work' || zone.type === 'custom')
      );
  }

  async validateVenue(latitude: number, longitude: number): Promise<VenueValidation> {
    try {
      // Use reverse geocoding to get location details
      const results = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (results.length > 0) {
        const result = results[0];
        
        // Analyze the location to determine if it's a public venue
        const venueAnalysis = this.analyzeVenueType(result);
        
        return {
          isPublicVenue: venueAnalysis.isPublic,
          venueName: venueAnalysis.name,
          venueType: venueAnalysis.type,
          confidence: venueAnalysis.confidence,
        };
      }
    } catch (error) {
      console.error('Venue validation failed:', error);
    }

    // Default to not allowing matches if we can't validate
    return {
      isPublicVenue: false,
      confidence: 0,
    };
  }

  private analyzeVenueType(geocodeResult: Location.LocationGeocodedAddress) {
    const name = geocodeResult.name?.toLowerCase() || '';
    const street = geocodeResult.street?.toLowerCase() || '';
    const district = geocodeResult.district?.toLowerCase() || '';
    
    // Public venue indicators
    const publicVenueKeywords = [
      'restaurant', 'cafe', 'coffee', 'bar', 'pub', 'club', 'gym', 'fitness',
      'mall', 'shop', 'store', 'market', 'park', 'beach', 'library', 'museum',
      'theater', 'cinema', 'hotel', 'hospital', 'university', 'college', 'school',
      'church', 'temple', 'mosque', 'station', 'airport', 'plaza', 'square',
      'center', 'gallery', 'spa', 'salon', 'bank', 'pharmacy', 'clinic'
    ];

    // Private/residential indicators
    const privateKeywords = [
      'residential', 'apartment', 'condo', 'house', 'home', 'private',
      'residence', 'dwelling', 'estate', 'villa', 'townhouse'
    ];

    let isPublic = false;
    let confidence = 0;
    let venueType = 'unknown';
    let venueName = name || street || district || 'Unknown Location';

    // Check for public venue keywords
    for (const keyword of publicVenueKeywords) {
      if (name.includes(keyword) || street.includes(keyword) || district.includes(keyword)) {
        isPublic = true;
        confidence = Math.min(confidence + 0.3, 1.0);
        venueType = this.categorizeVenueType(keyword);
      }
    }

    // Check for private/residential keywords
    for (const keyword of privateKeywords) {
      if (name.includes(keyword) || street.includes(keyword) || district.includes(keyword)) {
        isPublic = false;
        confidence = Math.min(confidence + 0.4, 1.0);
        venueType = 'residential';
        break;
      }
    }

    // If no clear indicators, use heuristics
    if (confidence < 0.3) {
      // Commercial areas are more likely to be public
      if (street.includes('main') || street.includes('broadway') || 
          street.includes('avenue') || district.includes('downtown') ||
          district.includes('commercial') || district.includes('business')) {
        isPublic = true;
        confidence = 0.6;
        venueType = 'commercial area';
      } else {
        // Default to private for safety
        isPublic = false;
        confidence = 0.5;
      }
    }

    return {
      isPublic,
      name: venueName,
      type: venueType,
      confidence,
    };
  }

  private categorizeVenueType(keyword: string): string {
    const categories: { [key: string]: string } = {
      'restaurant': 'Restaurant',
      'cafe': 'Cafe',
      'coffee': 'Coffee Shop',
      'bar': 'Bar',
      'pub': 'Pub',
      'club': 'Club',
      'gym': 'Fitness Center',
      'fitness': 'Fitness Center',
      'mall': 'Shopping Mall',
      'shop': 'Retail Store',
      'store': 'Retail Store',
      'market': 'Market',
      'park': 'Park',
      'beach': 'Beach',
      'library': 'Library',
      'museum': 'Museum',
      'theater': 'Theater',
      'cinema': 'Cinema',
      'hotel': 'Hotel',
      'hospital': 'Hospital',
      'university': 'University',
      'college': 'College',
      'school': 'School',
    };

    return categories[keyword] || 'Public Venue';
  }

  isLocationInPrivateZone(
    latitude: number, 
    longitude: number, 
    privateZones: PrivateZone[]
  ): boolean {
    for (const zone of privateZones) {
      const distance = this.calculateDistance(
        latitude, 
        longitude, 
        zone.latitude, 
        zone.longitude
      );
      
      if (distance <= zone.radius) {
        return true;
      }
    }
    return false;
  }

  private calculateDistance(
    lat1: number, 
    lon1: number, 
    lat2: number, 
    lon2: number
  ): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

  createPrivateZone(
    name: string,
    latitude: number,
    longitude: number,
    radius: number,
    type: 'home' | 'work' | 'custom'
  ): PrivateZone {
    return {
      id: Date.now().toString(),
      name,
      latitude,
      longitude,
      radius,
      type,
    };
  }

  validatePrivacyCompliance(
    encounterLatitude: number,
    encounterLongitude: number,
    privacySettings: PrivacySettings,
    venueValidation?: VenueValidation
  ): boolean {
    // Check if location is in a private zone
    if (this.isLocationInPrivateZone(
      encounterLatitude, 
      encounterLongitude, 
      privacySettings.privateZones
    )) {
      return false;
    }

    // Check venue-only matching setting
    if (privacySettings.venueOnlyMatching) {
      if (!venueValidation || !venueValidation.isPublicVenue) {
        return false;
      }
    }

    return true;
  }
}

export const privacyService = new PrivacyService();