# Khem Dating App - Complete Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [React Native & TypeScript Tutorial](#react-native--typescript-tutorial)
4. [Features Deep Dive](#features-deep-dive)
5. [Database Schema](#database-schema)
6. [API Services](#api-services)
7. [Development Guide](#development-guide)
8. [Deployment](#deployment)

## Project Overview

Khem is a revolutionary proximity-based dating app that connects people who cross paths in real life. Unlike traditional dating apps that rely solely on photos and profiles, Khem uses smart location tracking to identify when users have been in the same places, creating more meaningful connections based on shared experiences and locations.

### Key Features
- **Smart Proximity Matching**: Advanced algorithm that tracks when users visit the same venues
- **Privacy-First Design**: Venue-only matching with private zone exclusions
- **Real-time Messaging**: Instant messaging with match notifications
- **Instagram Integration**: Showcase personality through Instagram photos
- **Comprehensive Profiles**: Rich profiles with photos, interests, and verification

### Technology Stack
- **Frontend**: React Native with Expo
- **Backend**: Supabase (PostgreSQL + Real-time subscriptions)
- **Authentication**: Supabase Auth
- **Storage**: Supabase Storage for photos
- **Location Services**: Expo Location
- **Notifications**: Expo Notifications
- **Navigation**: Expo Router

## Architecture

### Project Structure
```
khem-dating-app/
├── app/                    # Expo Router pages
│   ├── (auth)/            # Authentication screens
│   ├── (tabs)/            # Main app tabs
│   └── _layout.tsx        # Root layout
├── components/            # Reusable UI components
├── services/             # Business logic & API calls
├── hooks/                # Custom React hooks
├── types/                # TypeScript type definitions
├── lib/                  # Third-party configurations
├── supabase/             # Database migrations
└── docs/                 # Documentation
```

### Data Flow
1. **Authentication**: User signs up/in through Supabase Auth
2. **Profile Creation**: User data stored in PostgreSQL via Supabase
3. **Location Tracking**: Expo Location tracks user movement
4. **Proximity Detection**: Algorithm calculates encounter scores
5. **Matching**: Users can like/pass on profiles, creating matches
6. **Messaging**: Real-time chat through Supabase subscriptions

## React Native & TypeScript Tutorial

### Understanding React Native

React Native is a framework that lets you build mobile apps using React and JavaScript/TypeScript. Instead of creating separate iOS and Android apps, you write one codebase that works on both platforms.

#### Key Concepts

**1. Components**
Everything in React Native is a component. Think of components as building blocks:

```typescript
// A simple component
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

function WelcomeMessage() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Welcome to Khem!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#f0f0f0',
  },
  text: {
    fontSize: 18,
    color: '#333',
  },
});
```

**2. JSX Syntax**
JSX lets you write HTML-like code in JavaScript:

```typescript
// Instead of creating DOM elements manually:
const element = React.createElement('div', {className: 'greeting'}, 'Hello!');

// You can write:
const element = <View style={styles.greeting}>Hello!</View>;
```

**3. Props (Properties)**
Props are how you pass data between components:

```typescript
// Parent component
function App() {
  return <UserProfile name="Emma" age={25} />;
}

// Child component
function UserProfile({ name, age }: { name: string; age: number }) {
  return (
    <View>
      <Text>{name}, {age}</Text>
    </View>
  );
}
```

**4. State**
State is data that can change over time:

```typescript
import React, { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0); // Initial value is 0
  
  return (
    <View>
      <Text>Count: {count}</Text>
      <TouchableOpacity onPress={() => setCount(count + 1)}>
        <Text>Increment</Text>
      </TouchableOpacity>
    </View>
  );
}
```

### Understanding TypeScript

TypeScript adds type safety to JavaScript, helping catch errors before they happen.

#### Basic Types

```typescript
// Primitive types
let name: string = "Emma";
let age: number = 25;
let isVerified: boolean = true;

// Arrays
let interests: string[] = ["travel", "photography"];
let scores: number[] = [85, 92, 78];

// Objects
let user: {
  name: string;
  age: number;
  verified: boolean;
} = {
  name: "Emma",
  age: 25,
  verified: true
};
```

#### Interfaces
Interfaces define the shape of objects:

```typescript
interface User {
  id: string;
  name: string;
  age: number;
  photos: string[];
  verified: boolean;
  interests: string[];
}

// Using the interface
function displayUser(user: User) {
  console.log(`${user.name}, ${user.age}`);
}
```

#### Function Types

```typescript
// Function with typed parameters and return type
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  // Implementation
  return 0;
}

// Arrow function
const greetUser = (name: string): string => {
  return `Hello, ${name}!`;
};

// Function that returns nothing (void)
function logMessage(message: string): void {
  console.log(message);
}
```

### How Khem Uses These Concepts

Let's examine how these concepts are applied in the Khem app:

#### 1. SwipeCard Component Analysis

```typescript
// File: components/SwipeCard.tsx
import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity } from 'react-native';
import { User } from '@/types/User';

// Interface defines the props this component expects
interface SwipeCardProps {
  user: User;                    // User object with type safety
  onLike: () => void;           // Function that returns nothing
  onPass: () => void;           // Function that returns nothing
  onSuperLike: () => void;      // Function that returns nothing
  style?: any;                  // Optional style prop
}

export function SwipeCard({ user, onLike, onPass, onSuperLike, style }: SwipeCardProps) {
  // State for tracking current photo index
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState<number>(0);
  
  // Function to go to next photo
  const nextPhoto = () => {
    if (currentPhotoIndex < user.photos.length - 1) {
      setCurrentPhotoIndex(currentPhotoIndex + 1);
    }
  };

  return (
    <View style={[styles.card, style]}>
      {/* Display current photo */}
      <TouchableOpacity onPress={nextPhoto}>
        <Image source={{ uri: user.photos[currentPhotoIndex] }} style={styles.image} />
      </TouchableOpacity>
      
      {/* User information */}
      <Text style={styles.name}>{user.name}, {user.age}</Text>
      <Text style={styles.bio}>{user.bio}</Text>
      
      {/* Action buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity onPress={onPass}>
          <Text>Pass</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onSuperLike}>
          <Text>Super Like</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onLike}>
          <Text>Like</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
```

**What's happening here:**
1. **TypeScript Interface**: `SwipeCardProps` defines exactly what props this component needs
2. **State Management**: `useState` tracks which photo is currently displayed
3. **Event Handling**: Functions like `nextPhoto` respond to user interactions
4. **Props Usage**: The component receives user data and callback functions from its parent

#### 2. Authentication Hook Analysis

```typescript
// File: hooks/useAuth.ts
import { useState, useEffect } from 'react';
import { authService, AuthUser } from '@/services/AuthService';

export function useAuth() {
  // State to track current user
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Effect runs when component mounts
  useEffect(() => {
    const getInitialSession = async () => {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      setLoading(false);
    };

    getInitialSession();

    // Listen for authentication changes
    const { data: { subscription } } = authService.onAuthStateChange(async (session) => {
      if (session?.user) {
        const currentUser = await authService.getCurrentUser();
        setUser(currentUser);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    // Cleanup function
    return () => {
      subscription.unsubscribe();
    };
  }, []); // Empty dependency array means this runs once

  // Functions to handle authentication
  const signIn = async (email: string, password: string) => {
    setLoading(true);
    const result = await authService.signIn(email, password);
    setLoading(false);
    return result;
  };

  const signOut = async () => {
    setLoading(true);
    const result = await authService.signOut();
    setUser(null);
    setLoading(false);
    return result;
  };

  // Return state and functions for components to use
  return {
    user,
    loading,
    signIn,
    signOut,
  };
}
```

**Key concepts demonstrated:**
1. **Custom Hooks**: Reusable logic that can be shared between components
2. **useEffect**: Handles side effects like API calls and subscriptions
3. **Async/Await**: Modern way to handle asynchronous operations
4. **Type Safety**: TypeScript ensures we handle null values properly

#### 3. Service Layer Analysis

```typescript
// File: services/AuthService.ts
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';

// Type aliases for cleaner code
type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];

class AuthService {
  // Method to sign up a new user
  async signUp(
    email: string, 
    password: string, 
    profileData: Omit<ProfileInsert, 'id'>
  ): Promise<{ user: AuthUser | null; error: Error | null }> {
    try {
      // Create authentication record
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) {
        return { user: null, error: authError };
      }

      // Create profile record
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user!.id,
          ...profileData,
        })
        .select()
        .single();

      if (profileError) {
        return { user: null, error: profileError };
      }

      return {
        user: {
          ...authData.user!,
          profile,
        },
        error: null,
      };
    } catch (error) {
      return { user: null, error: error as Error };
    }
  }
}
```

**Advanced TypeScript concepts:**
1. **Generic Types**: `Database['public']['Tables']['profiles']['Row']` extracts types from database schema
2. **Utility Types**: `Omit<ProfileInsert, 'id'>` creates a new type excluding the 'id' field
3. **Promise Types**: `Promise<{ user: AuthUser | null; error: Error | null }>` defines what the async function returns
4. **Error Handling**: Proper try/catch with typed error responses

### Building Your First Component

Let's walk through creating a simple component from scratch:

```typescript
// 1. Start with imports
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Heart } from 'lucide-react-native';

// 2. Define the props interface
interface LikeButtonProps {
  onPress: () => void;
  isLiked: boolean;
}

// 3. Create the component
export function LikeButton({ onPress, isLiked }: LikeButtonProps) {
  return (
    <TouchableOpacity 
      style={[styles.button, isLiked && styles.buttonLiked]} 
      onPress={onPress}
    >
      <Heart 
        size={24} 
        color={isLiked ? 'white' : '#FF4458'} 
        fill={isLiked ? 'white' : 'none'} 
      />
      <Text style={[styles.text, isLiked && styles.textLiked]}>
        {isLiked ? 'Liked' : 'Like'}
      </Text>
    </TouchableOpacity>
  );
}

// 4. Define styles
const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FF4458',
    backgroundColor: 'white',
  },
  buttonLiked: {
    backgroundColor: '#FF4458',
  },
  text: {
    marginLeft: 8,
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FF4458',
  },
  textLiked: {
    color: 'white',
  },
});
```

**How to use this component:**

```typescript
function ProfileScreen() {
  const [isLiked, setIsLiked] = useState(false);

  const handleLike = () => {
    setIsLiked(!isLiked);
    // Additional logic like API calls would go here
  };

  return (
    <View>
      <LikeButton onPress={handleLike} isLiked={isLiked} />
    </View>
  );
}
```

## Features Deep Dive

### 1. Proximity Matching System

The core innovation of Khem is its proximity matching algorithm. Here's how it works:

#### Location Tracking
```typescript
// services/ProximityService.ts
class ProximityService {
  async startLocationTracking(): Promise<void> {
    this.locationSubscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: 30000, // Update every 30 seconds
        distanceInterval: 10, // Update every 10 meters
      },
      (location) => {
        this.processLocationUpdate(location);
      }
    );
  }

  private processLocationUpdate(location: Location.LocationObject): void {
    // Check if location is in a private zone
    if (this.isInPrivateZone(location)) {
      return; // Don't record encounters in private zones
    }

    // Check if location is a public venue (if venue-only matching is enabled)
    if (this.userSettings.venueOnlyMatching) {
      const isPublicVenue = this.validateVenue(location);
      if (!isPublicVenue) return;
    }

    // Record potential encounters with other users
    this.recordProximityEncounters(location);
  }
}
```

#### Scoring Algorithm
The proximity score is calculated using three factors:

1. **Frequency Score (40% weight)**: How often you've been in the same places
2. **Proximity Score (40% weight)**: How close you were to each other
3. **Recency Score (20% weight)**: How recently you encountered each other

```typescript
calculateProximityScore(encounters: ProximityEncounter[]): number {
  const frequencyScore = Math.min(encounters.length * 10, 100);
  
  const averageDistance = encounters.reduce((sum, e) => sum + e.distance, 0) / encounters.length;
  const proximityScore = averageDistance <= 20 ? 100 : 
                        averageDistance <= 50 ? 80 : 
                        averageDistance <= 100 ? 60 : 40;
  
  const hoursSinceLastEncounter = (Date.now() - lastEncounter.getTime()) / (1000 * 60 * 60);
  const recencyScore = hoursSinceLastEncounter <= 24 ? 100 : 
                      hoursSinceLastEncounter <= 72 ? 80 : 60;
  
  return (frequencyScore * 0.4) + (proximityScore * 0.4) + (recencyScore * 0.2);
}
```

### 2. Privacy System

Khem implements a comprehensive privacy system:

#### Private Zones
Users can mark areas where they never want to generate matches:

```typescript
interface PrivateZone {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  type: 'home' | 'work' | 'custom';
}

isLocationInPrivateZone(latitude: number, longitude: number): boolean {
  for (const zone of this.privateZones) {
    const distance = this.calculateDistance(latitude, longitude, zone.latitude, zone.longitude);
    if (distance <= zone.radius) {
      return true;
    }
  }
  return false;
}
```

#### Venue-Only Matching
When enabled, matches only occur at public venues:

```typescript
async validateVenue(latitude: number, longitude: number): Promise<boolean> {
  const results = await Location.reverseGeocodeAsync({ latitude, longitude });
  
  if (results.length > 0) {
    const result = results[0];
    const venueAnalysis = this.analyzeVenueType(result);
    return venueAnalysis.isPublic;
  }
  
  return false; // Default to private for safety
}
```

### 3. Real-time Messaging

Khem uses Supabase's real-time capabilities for instant messaging:

```typescript
// Subscribe to new messages
subscribeToMessages(conversationId: string, callback: (message: Message) => void) {
  return supabase
    .channel(`messages:${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        callback(payload.new as Message);
      }
    )
    .subscribe();
}

// Send a message
async sendMessage(conversationId: string, senderId: string, content: string) {
  const { data: message, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content,
    })
    .select()
    .single();

  return { message, error };
}
```

## Database Schema

### Core Tables

#### Profiles
```sql
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  name text NOT NULL,
  age integer NOT NULL CHECK (age >= 18 AND age <= 100),
  bio text DEFAULT '',
  location text DEFAULT '',
  occupation text DEFAULT '',
  verified boolean DEFAULT false,
  interests text[] DEFAULT '{}',
  instagram_handle text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

#### Proximity Encounters
```sql
CREATE TABLE proximity_encounters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile1_id uuid NOT NULL REFERENCES profiles(id),
  profile2_id uuid NOT NULL REFERENCES profiles(id),
  latitude decimal(10, 8) NOT NULL,
  longitude decimal(11, 8) NOT NULL,
  distance integer NOT NULL,
  duration integer NOT NULL DEFAULT 0,
  venue_name text,
  venue_category text,
  encounter_method text CHECK (encounter_method IN ('gps', 'bluetooth', 'both')),
  created_at timestamptz DEFAULT now()
);
```

#### Matches
```sql
CREATE TABLE matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile1_id uuid NOT NULL REFERENCES profiles(id),
  profile2_id uuid NOT NULL REFERENCES profiles(id),
  matched_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true,
  CHECK (profile1_id < profile2_id), -- Ensures consistent ordering
  UNIQUE(profile1_id, profile2_id)
);
```

### Database Functions

#### Automatic Match Creation
```sql
CREATE OR REPLACE FUNCTION check_and_create_match()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.interaction_type IN ('like', 'super_like') THEN
    IF EXISTS (
      SELECT 1 FROM user_interactions 
      WHERE from_profile_id = NEW.to_profile_id 
      AND to_profile_id = NEW.from_profile_id 
      AND interaction_type IN ('like', 'super_like')
    ) THEN
      INSERT INTO matches (profile1_id, profile2_id)
      VALUES (
        LEAST(NEW.from_profile_id, NEW.to_profile_id),
        GREATEST(NEW.from_profile_id, NEW.to_profile_id)
      )
      ON CONFLICT (profile1_id, profile2_id) DO NOTHING;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

## API Services

### Service Architecture

Khem uses a service-oriented architecture where each service handles a specific domain:

1. **AuthService**: User authentication and session management
2. **ProfileService**: Profile CRUD operations and photo management
3. **MatchingService**: Swiping logic and proximity matching
4. **MessagingService**: Real-time chat functionality
5. **ProximityService**: Location tracking and encounter detection

### Error Handling Pattern

All services follow a consistent error handling pattern:

```typescript
async serviceMethod(): Promise<{ data: T | null; error: Error | null }> {
  try {
    const { data, error } = await supabase.from('table').select();
    
    if (error) {
      return { data: null, error };
    }
    
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}
```

This pattern ensures:
- Consistent error handling across the app
- Type safety with TypeScript
- Clear separation between success and error states

## Development Guide

### Setting Up the Development Environment

1. **Install Dependencies**
```bash
npm install
```

2. **Set Up Environment Variables**
Create a `.env` file with your Supabase credentials:
```
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

3. **Run Database Migrations**
```bash
npx supabase db push
```

4. **Start Development Server**
```bash
npm run dev
```

### Code Style Guidelines

1. **File Naming**
   - Components: PascalCase (e.g., `SwipeCard.tsx`)
   - Services: PascalCase with Service suffix (e.g., `AuthService.ts`)
   - Hooks: camelCase with use prefix (e.g., `useAuth.ts`)
   - Types: PascalCase (e.g., `User.ts`)

2. **Component Structure**
```typescript
// 1. Imports (external libraries first, then internal)
import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { CustomComponent } from '@/components/CustomComponent';

// 2. Types and interfaces
interface ComponentProps {
  // props definition
}

// 3. Component definition
export function Component({ prop1, prop2 }: ComponentProps) {
  // 4. State and hooks
  const [state, setState] = useState();
  
  // 5. Event handlers
  const handleEvent = () => {
    // handler logic
  };
  
  // 6. Render
  return (
    <View>
      {/* JSX */}
    </View>
  );
}

// 7. Styles
const styles = StyleSheet.create({
  // styles
});
```

3. **TypeScript Best Practices**
   - Always define interfaces for props and complex objects
   - Use utility types (`Omit`, `Pick`, `Partial`) when appropriate
   - Avoid `any` type - use `unknown` if you must
   - Use optional chaining (`?.`) for potentially undefined values

### Testing Strategy

1. **Unit Tests**: Test individual functions and components
2. **Integration Tests**: Test service interactions with database
3. **E2E Tests**: Test complete user flows

Example test:
```typescript
import { calculateProximityScore } from '@/services/ProximityService';

describe('ProximityService', () => {
  it('should calculate correct proximity score', () => {
    const encounters = [
      { distance: 10, timestamp: new Date() },
      { distance: 15, timestamp: new Date() },
    ];
    
    const score = calculateProximityScore(encounters);
    expect(score).toBeGreaterThan(80);
  });
});
```

## Deployment

### Building for Production

1. **Web Deployment**
```bash
npm run build:web
```

2. **Mobile App Store Deployment**
```bash
eas build --platform all
eas submit --platform all
```

### Environment Configuration

Different environments require different configurations:

- **Development**: Local Supabase instance
- **Staging**: Staging Supabase project
- **Production**: Production Supabase project with proper security rules

### Performance Optimization

1. **Image Optimization**: Use appropriate image sizes and formats
2. **Bundle Splitting**: Lazy load screens and components
3. **Database Indexing**: Ensure proper indexes on frequently queried columns
4. **Caching**: Implement proper caching strategies for API responses

## How You Could Build This Yourself

### Phase 1: Basic Setup (Week 1-2)
1. Set up Expo project with TypeScript
2. Configure Supabase and create basic auth
3. Create simple profile creation flow
4. Build basic navigation structure

### Phase 2: Core Features (Week 3-6)
1. Implement user profiles with photo upload
2. Create swipe interface for browsing profiles
3. Add basic matching logic (like/pass)
4. Build simple messaging system

### Phase 3: Proximity Features (Week 7-10)
1. Add location tracking with proper permissions
2. Implement proximity detection algorithm
3. Create privacy settings and private zones
4. Build proximity-based matching interface

### Phase 4: Polish & Advanced Features (Week 11-12)
1. Add Instagram integration
2. Implement push notifications
3. Create insights and analytics
4. Add advanced privacy controls

### Learning Path Recommendations

1. **Start with React fundamentals**: Components, props, state, effects
2. **Learn TypeScript basics**: Types, interfaces, generics
3. **Understand React Native specifics**: Navigation, styling, platform differences
4. **Master state management**: useState, useEffect, custom hooks
5. **Learn backend integration**: API calls, authentication, real-time updates
6. **Practice with small projects**: Build simple apps to reinforce concepts

### Key Resources for Learning

1. **React Native Documentation**: https://reactnative.dev/
2. **TypeScript Handbook**: https://www.typescriptlang.org/docs/
3. **Expo Documentation**: https://docs.expo.dev/
4. **Supabase Documentation**: https://supabase.com/docs

Remember: Building an app like Khem is a significant undertaking. Start small, focus on one feature at a time, and gradually build up complexity. The most important thing is to understand the fundamentals before moving to advanced features.