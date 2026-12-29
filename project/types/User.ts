export interface User {
  id: string;
  username?: string | null;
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

export interface DisplayNameCandidate {
  username?: string | null;
  name?: string | null;
}

/**
 * Public display label for Discover, Matches, Notifications, and Chat.
 * Prefers username, then non-email name during transition, then 'Khem User'.
 */
export function getPublicDisplayName(
  user?: DisplayNameCandidate | null
): string {
  const handle = typeof user?.username === 'string' ? user.username.trim() : '';
  if (handle.length > 0 && !handle.includes('@')) {
    return handle;
  }

  const fallback = typeof user?.name === 'string' ? user.name.trim() : '';
  if (fallback.length > 0 && !fallback.includes('@')) {
    return fallback;
  }

  return 'Khem User';
}

/**
 * Full name for the full profile view. Returns null if missing or email-like
 * so stale uncleaned values do not render in the UI.
 */
export function getFullName(
  user?: Pick<DisplayNameCandidate, 'name'> | null
): string | null {
  const fullName = typeof user?.name === 'string' ? user.name.trim() : '';
  if (fullName.length > 0 && !fullName.includes('@')) {
    return fullName;
  }
  return null;
}
