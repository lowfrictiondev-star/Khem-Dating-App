import type { Database } from './database';

type ProfilePhoto = Database['public']['Tables']['profile_photos']['Row'];

export interface DatingPreferences {
  id: string;
  profileId: string;
  
  // Basic preferences
  lookingForGender: Gender[];
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  
  // Relationship preferences
  relationshipStatusPref: RelationshipStatus[];
  
  // Physical preferences
  heightMinCm?: number;
  heightMaxCm?: number;
  bodyTypePref: BodyType[];
  
  // Lifestyle preferences
  hasKidsPref: KidsStatus[];
  smokingPref: SmokingStatus[];
  drinkingPref: DrinkingStatus[];
  religionPref: Religion[];
  
  // Dealbreakers
  dealbreakers: string[];
  
  createdAt: string;
  updatedAt: string;
}

export type RelationshipStatus = 'single' | 'married' | 'open' | 'complicated';

export type Gender = 'man' | 'woman' | 'trans_man' | 'trans_woman' | 'non_binary' | 'other';

export type Pronouns = 'he/him' | 'she/her' | 'they/them' | 'he/they' | 'she/they' | 'other';

export type BodyType = 'slim' | 'athletic' | 'average' | 'more_to_love' | 'prefer_not_to_say';

export type KidsStatus = 'yes' | 'no' | 'want' | 'dont_want';

export type SmokingStatus = 'never' | 'socially' | 'regularly';

export type DrinkingStatus = 'never' | 'socially' | 'regularly';

export type Religion = 
  | 'christian' 
  | 'islam' 
  | 'catholic' 
  | 'judaism' 
  | 'buddhist' 
  | 'sikh' 
  | 'hindu' 
  | 'agnostic' 
  | 'atheist' 
  | 'spiritual' 
  | 'other' 
  | 'prefer_not_to_say';

export interface UserProfile {
  id: string;
  username?: string | null;
  name: string;
  age: number;
  bio: string;
  location: string;
  occupation: string;
  verified: boolean;
  interests: string[];
  photos?: ProfilePhoto[];
  instagramHandle?: string;
  
  // Personal attributes
  relationshipStatus: RelationshipStatus;
  gender: Gender;
  pronouns: Pronouns;
  heightCm?: number;
  bodyType?: BodyType;
  hasKids?: KidsStatus;
  smoking?: SmokingStatus;
  drinking?: DrinkingStatus;
  religion?: Religion;
  
  createdAt: string;
  updatedAt: string;
}

export interface CompatibilityScore {
  userId: string;
  totalScore: number;
  proximityScore: number;
  preferenceScore: number;
  interestScore: number;
  isCompatible: boolean;
  breakdown: {
    frequency: number;
    proximity: number;
    recency: number;
    preferences: number;
    interests: number;
  };
}

// Helper functions for UI
export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
  { value: 'trans_man', label: 'Trans Man' },
  { value: 'trans_woman', label: 'Trans Woman' },
  { value: 'non_binary', label: 'Non-Binary' },
  { value: 'other', label: 'Other' },
];

export const PRONOUN_OPTIONS: { value: Pronouns; label: string }[] = [
  { value: 'he/him', label: 'He/Him' },
  { value: 'she/her', label: 'She/Her' },
  { value: 'they/them', label: 'They/Them' },
  { value: 'he/they', label: 'He/They' },
  { value: 'she/they', label: 'She/They' },
  { value: 'other', label: 'Other' },
];

export const RELATIONSHIP_STATUS_OPTIONS: { value: RelationshipStatus; label: string }[] = [
  { value: 'single', label: 'Single' },
  { value: 'married', label: 'Married' },
  { value: 'open', label: 'Open Relationship' },
  { value: 'complicated', label: 'It\'s Complicated' },
];

export const BODY_TYPE_OPTIONS: { value: BodyType; label: string }[] = [
  { value: 'slim', label: 'Slim' },
  { value: 'athletic', label: 'Athletic' },
  { value: 'average', label: 'Average' },
  { value: 'more_to_love', label: 'More to Love' },
  { value: 'prefer_not_to_say', label: 'Prefer Not to Say' },
];

export const KIDS_STATUS_OPTIONS: { value: KidsStatus; label: string }[] = [
  { value: 'yes', label: 'Have Kids' },
  { value: 'no', label: 'No Kids' },
  { value: 'want', label: 'Want Kids' },
  { value: 'dont_want', label: 'Don\'t Want Kids' },
];

export const SMOKING_OPTIONS: { value: SmokingStatus; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'socially', label: 'Socially' },
  { value: 'regularly', label: 'Regularly' },
];

export const DRINKING_OPTIONS: { value: DrinkingStatus; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'socially', label: 'Socially' },
  { value: 'regularly', label: 'Regularly' },
];

export const RELIGION_OPTIONS: { value: Religion; label: string }[] = [
  { value: 'christian', label: 'Christian' },
  { value: 'islam', label: 'Islam' },
  { value: 'catholic', label: 'Catholic' },
  { value: 'judaism', label: 'Judaism' },
  { value: 'buddhist', label: 'Buddhist' },
  { value: 'sikh', label: 'Sikh' },
  { value: 'hindu', label: 'Hindu' },
  { value: 'agnostic', label: 'Agnostic' },
  { value: 'atheist', label: 'Atheist' },
  { value: 'spiritual', label: 'Spiritual' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer Not to Say' },
];
