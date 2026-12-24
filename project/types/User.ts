export interface User {
  id: string;
  name: string;
  age: number;
  photos: string[];
  bio: string;
  location: string;
  occupation: string;
  distance: number;
  verified: boolean;
  interests: string[];
  instagramHandle?: string;
  instagramPhotos?: string[];
  privacySettings?: PrivacySettings;
}

export interface PrivacySettings {
  venueOnlyMatching: boolean;
  privateZones: PrivateZone[];
  showInstagram: boolean;
  allowNotifications: boolean;
}

export interface PrivateZone {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  type: 'home' | 'work' | 'custom';
}

export interface Match {
  id: string;
  user: User;
  matchedAt: Date;
  lastMessage?: Message;
}

export interface Message {
  id: string;
  text: string;
  senderId: string;
  timestamp: Date;
  read: boolean;
}

export interface Chat {
  id: string;
  matchId: string;
  messages: Message[];
}

export interface NotificationSettings {
  newMatches: boolean;
  newMessages: boolean;
  proximityAlerts: boolean;
  pushEnabled: boolean;
}