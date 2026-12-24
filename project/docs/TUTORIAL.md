# React Native & TypeScript Tutorial for Beginners

## Introduction

This tutorial will teach you React Native and TypeScript using the Khem dating app as a practical example. We'll start with the basics and gradually build up to more complex concepts.

## Chapter 1: Understanding the Basics

### What is React Native?

React Native is like building with LEGO blocks, but for mobile apps. Instead of learning separate languages for iPhone (Swift) and Android (Java/Kotlin), you write one set of code that works on both platforms.

Think of it this way:
- **Traditional approach**: Build two separate houses (one for iOS, one for Android)
- **React Native approach**: Build one blueprint that can create houses for both platforms

### What is TypeScript?

TypeScript is JavaScript with superpowers. It helps catch mistakes before your app crashes.

**JavaScript (can cause problems):**
```javascript
function greetUser(name) {
  return "Hello " + name.toUpperCase();
}

greetUser(123); // This will crash! Numbers don't have toUpperCase()
```

**TypeScript (catches problems early):**
```typescript
function greetUser(name: string): string {
  return "Hello " + name.toUpperCase();
}

greetUser(123); // TypeScript says: "Error! Expected string, got number"
```

## Chapter 2: Your First Component

Let's start by understanding a simple component from Khem:

```typescript
// File: components/WelcomeMessage.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

// This is like creating a custom LEGO block
function WelcomeMessage() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Welcome to Khem!</Text>
    </View>
  );
}

// Styles are like paint colors for your LEGO blocks
const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#FF6B6B',
    borderRadius: 10,
  },
  text: {
    fontSize: 18,
    color: 'white',
    textAlign: 'center',
  },
});

export default WelcomeMessage;
```

**Breaking it down:**

1. **Import statements**: Like getting tools from your toolbox
   ```typescript
   import React from 'react';  // The main React library
   import { View, Text } from 'react-native';  // Mobile-specific components
   ```

2. **Function component**: Your custom LEGO block
   ```typescript
   function WelcomeMessage() {
     // What this component looks like
   }
   ```

3. **JSX**: HTML-like syntax for describing the UI
   ```typescript
   <View>  {/* Like a <div> in HTML */}
     <Text>Welcome to Khem!</Text>  {/* Like <p> in HTML */}
   </View>
   ```

4. **Styles**: How things look
   ```typescript
   const styles = StyleSheet.create({
     container: {
       padding: 20,  // Space inside the container
       backgroundColor: '#FF6B6B',  // Background color
     },
   });
   ```

## Chapter 3: Adding Interactivity with State

State is like the app's memory. It remembers things that can change.

Let's look at a like button from Khem:

```typescript
// File: components/LikeButton.tsx
import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Heart } from 'lucide-react-native';

function LikeButton() {
  // useState is like giving your component a memory
  // isLiked starts as false (not liked)
  // setIsLiked is the function to change the memory
  const [isLiked, setIsLiked] = useState(false);

  // This function runs when the button is pressed
  const handlePress = () => {
    setIsLiked(!isLiked); // Flip the value: false becomes true, true becomes false
  };

  return (
    <TouchableOpacity style={styles.button} onPress={handlePress}>
      <Heart 
        size={24} 
        color={isLiked ? 'red' : 'gray'}  // Red if liked, gray if not
        fill={isLiked ? 'red' : 'none'}   // Filled if liked, empty if not
      />
      <Text style={styles.text}>
        {isLiked ? 'Liked!' : 'Like'}  {/* Different text based on state */}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',  // Put icon and text side by side
    alignItems: 'center',  // Center them vertically
    padding: 10,
  },
  text: {
    marginLeft: 8,  // Space between icon and text
    fontSize: 16,
  },
});

export default LikeButton;
```

**Key concepts:**

1. **useState Hook**: Gives components memory
   ```typescript
   const [value, setValue] = useState(initialValue);
   ```

2. **Event Handling**: Responding to user actions
   ```typescript
   const handlePress = () => {
     // Do something when pressed
   };
   ```

3. **Conditional Rendering**: Show different things based on state
   ```typescript
   {isLiked ? 'Liked!' : 'Like'}  // If liked, show "Liked!", otherwise show "Like"
   ```

## Chapter 4: TypeScript Types and Interfaces

TypeScript helps us define what kind of data we expect. Let's look at how Khem defines a user:

```typescript
// File: types/User.ts

// Interface is like a blueprint for an object
interface User {
  id: string;           // Must be text
  name: string;         // Must be text
  age: number;          // Must be a number
  photos: string[];     // Must be an array of text (photo URLs)
  bio: string;          // Must be text
  location: string;     // Must be text
  verified: boolean;    // Must be true or false
  interests: string[];  // Must be an array of text
}

// Example of a user object that follows this blueprint:
const exampleUser: User = {
  id: "123",
  name: "Emma",
  age: 25,
  photos: ["https://example.com/photo1.jpg", "https://example.com/photo2.jpg"],
  bio: "Love hiking and coffee!",
  location: "New York",
  verified: true,
  interests: ["hiking", "coffee", "photography"]
};
```

Now let's use this type in a component:

```typescript
// File: components/UserCard.tsx
import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { User } from '@/types/User';  // Import our User type

// Props interface - what this component needs to work
interface UserCardProps {
  user: User;  // Must be a User object
  onPress: () => void;  // Must be a function that returns nothing
}

// Component that displays a user card
function UserCard({ user, onPress }: UserCardProps) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <Image source={{ uri: user.photos[0] }} style={styles.photo} />
      <View style={styles.info}>
        <Text style={styles.name}>{user.name}, {user.age}</Text>
        <Text style={styles.location}>{user.location}</Text>
        <Text style={styles.bio}>{user.bio}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  photo: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 12,
  },
  info: {
    
  },
  name: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  location: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  bio: {
    fontSize: 14,
    lineHeight: 20,
  },
});

export default UserCard;
```

**What's happening:**

1. **Type Import**: We bring in our User type definition
2. **Props Interface**: We define what props this component expects
3. **Type Safety**: TypeScript ensures we use the user object correctly
4. **Destructuring**: `{ user, onPress }` extracts these from props

## Chapter 5: Working with Lists

Most apps need to show lists of data. Let's see how Khem displays a list of users:

```typescript
// File: screens/DiscoverScreen.tsx
import React, { useState, useEffect } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import { User } from '@/types/User';
import UserCard from '@/components/UserCard';

function DiscoverScreen() {
  // State to hold our list of users
  const [users, setUsers] = useState<User[]>([]);  // Array of User objects
  const [loading, setLoading] = useState(true);

  // useEffect runs when the component first appears
  useEffect(() => {
    loadUsers();
  }, []); // Empty array means "run once when component mounts"

  // Function to load users from an API
  const loadUsers = async () => {
    try {
      setLoading(true);
      // In a real app, this would be an API call
      const response = await fetch('/api/users');
      const userData = await response.json();
      setUsers(userData);
    } catch (error) {
      console.error('Failed to load users:', error);
    } finally {
      setLoading(false);
    }
  };

  // Function called when a user card is pressed
  const handleUserPress = (user: User) => {
    console.log('User pressed:', user.name);
    // Navigate to user detail screen
  };

  // Render function for each item in the list
  const renderUser = ({ item }: { item: User }) => (
    <UserCard 
      user={item} 
      onPress={() => handleUserPress(item)} 
    />
  );

  if (loading) {
    return (
      <View style={styles.loading}>
        <Text>Loading users...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={users}           // Array of data to display
        renderItem={renderUser} // Function to render each item
        keyExtractor={(item) => item.id} // Unique key for each item
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    padding: 16,
  },
});

export default DiscoverScreen;
```

**New concepts:**

1. **useEffect**: Runs code when component mounts or updates
   ```typescript
   useEffect(() => {
     // Code to run
   }, [dependencies]); // When to run it
   ```

2. **Async/Await**: Handle asynchronous operations (like API calls)
   ```typescript
   const loadData = async () => {
     const response = await fetch('/api/data');
     const data = await response.json();
   };
   ```

3. **FlatList**: Efficiently renders large lists
   ```typescript
   <FlatList
     data={arrayOfData}
     renderItem={({ item }) => <Component data={item} />}
     keyExtractor={(item) => item.id}
   />
   ```

## Chapter 6: Navigation Between Screens

Apps need multiple screens. Khem uses Expo Router for navigation:

```typescript
// File: app/_layout.tsx (Root layout)
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />  {/* Main app with tabs */}
      <Stack.Screen name="(auth)" />  {/* Authentication screens */}
    </Stack>
  );
}
```

```typescript
// File: app/(tabs)/_layout.tsx (Tab navigation)
import { Tabs } from 'expo-router';
import { Flame, Users, MessageCircle, User } from 'lucide-react-native';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"  // This becomes the "Discover" tab
        options={{
          title: 'Discover',
          tabBarIcon: ({ size, color }) => <Flame size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="matches"
        options={{
          title: 'Matches',
          tabBarIcon: ({ size, color }) => <Users size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarIcon: ({ size, color }) => <MessageCircle size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ size, color }) => <User size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
```

**Navigation concepts:**

1. **File-based routing**: File names become routes
   - `app/index.tsx` → `/` (home screen)
   - `app/profile.tsx` → `/profile`
   - `app/(tabs)/matches.tsx` → `/matches` (inside tabs)

2. **Nested navigation**: Tabs inside stacks, stacks inside tabs
3. **Screen options**: Configure how screens look and behave

## Chapter 7: Managing Complex State

As apps grow, state management becomes more complex. Let's look at how Khem manages authentication:

```typescript
// File: hooks/useAuth.ts
import { useState, useEffect } from 'react';
import { authService, AuthUser } from '@/services/AuthService';

// Custom hook for authentication
export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Check if user is already logged in when app starts
  useEffect(() => {
    const checkAuthState = async () => {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      setLoading(false);
    };

    checkAuthState();

    // Listen for authentication changes
    const unsubscribe = authService.onAuthStateChange((session) => {
      if (session?.user) {
        setUser(session.user);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    // Cleanup function - runs when component unmounts
    return () => {
      unsubscribe();
    };
  }, []);

  // Function to sign in
  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const result = await authService.signIn(email, password);
      if (result.user) {
        setUser(result.user);
      }
      return result;
    } finally {
      setLoading(false);
    }
  };

  // Function to sign out
  const signOut = async () => {
    setLoading(true);
    try {
      await authService.signOut();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  // Return state and functions for components to use
  return {
    user,
    loading,
    signIn,
    signOut,
    isAuthenticated: !!user,  // Convert user to boolean
  };
}
```

**Using the custom hook:**

```typescript
// File: app/_layout.tsx
import { useAuth } from '@/hooks/useAuth';

export default function RootLayout() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {user ? (
        <Stack.Screen name="(tabs)" />  {/* Show main app if logged in */}
      ) : (
        <Stack.Screen name="(auth)" />  {/* Show login if not logged in */}
      )}
    </Stack>
  );
}
```

**Custom hooks benefits:**

1. **Reusability**: Use the same logic in multiple components
2. **Separation of concerns**: Keep business logic separate from UI
3. **Easier testing**: Test logic independently from UI

## Chapter 8: Working with APIs and Databases

Khem uses Supabase for its backend. Let's see how to work with data:

```typescript
// File: services/ProfileService.ts
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';

// Type definitions from database schema
type Profile = Database['public']['Tables']['profiles']['Row'];

class ProfileService {
  // Get a user's profile
  async getProfile(profileId: string): Promise<{ profile: Profile | null; error: Error | null }> {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')  // Table name
        .select('*')       // Select all columns
        .eq('id', profileId)  // Where id equals profileId
        .single();         // Return single row

      if (error) {
        return { profile: null, error };
      }

      return { profile, error: null };
    } catch (error) {
      return { profile: null, error: error as Error };
    }
  }

  // Update a user's profile
  async updateProfile(profileId: string, updates: Partial<Profile>): Promise<{ profile: Profile | null; error: Error | null }> {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .update(updates)      // What to update
        .eq('id', profileId)  // Which row to update
        .select()             // Return updated row
        .single();

      if (error) {
        return { profile: null, error };
      }

      return { profile, error: null };
    } catch (error) {
      return { profile: null, error: error as Error };
    }
  }

  // Get profiles for discovery (excluding current user and already interacted users)
  async getDiscoveryProfiles(currentUserId: string, limit: number = 10): Promise<{ profiles: Profile[]; error: Error | null }> {
    try {
      // First, get users we've already interacted with
      const { data: interactions } = await supabase
        .from('user_interactions')
        .select('to_profile_id')
        .eq('from_profile_id', currentUserId);

      const excludeIds = interactions?.map(i => i.to_profile_id) || [];
      excludeIds.push(currentUserId); // Also exclude current user

      // Get profiles excluding the ones we've interacted with
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select(`
          *,
          profile_photos(*)
        `)
        .not('id', 'in', `(${excludeIds.join(',')})`)
        .limit(limit);

      if (error) {
        return { profiles: [], error };
      }

      return { profiles: profiles || [], error: null };
    } catch (error) {
      return { profiles: [], error: error as Error };
    }
  }
}

export const profileService = new ProfileService();
```

**Using the service in a component:**

```typescript
// File: screens/ProfileScreen.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { profileService } from '@/services/ProfileService';
import { useAuth } from '@/hooks/useAuth';

function ProfileScreen() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load profile when component mounts
  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user?.id]);

  const loadProfile = async () => {
    if (!user?.id) return;

    setLoading(true);
    const { profile, error } = await profileService.getProfile(user.id);
    
    if (error) {
      Alert.alert('Error', 'Failed to load profile');
    } else if (profile) {
      setProfile(profile);
      setBio(profile.bio || '');
    }
    
    setLoading(false);
  };

  const saveProfile = async () => {
    if (!user?.id) return;

    setSaving(true);
    const { profile: updatedProfile, error } = await profileService.updateProfile(user.id, {
      bio: bio,
    });

    if (error) {
      Alert.alert('Error', 'Failed to save profile');
    } else {
      Alert.alert('Success', 'Profile updated!');
      setProfile(updatedProfile);
    }

    setSaving(false);
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <Text>Loading profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Bio:</Text>
      <TextInput
        style={styles.input}
        value={bio}
        onChangeText={setBio}
        placeholder="Tell us about yourself..."
        multiline
      />
      
      <TouchableOpacity 
        style={[styles.button, saving && styles.buttonDisabled]} 
        onPress={saveProfile}
        disabled={saving}
      >
        <Text style={styles.buttonText}>
          {saving ? 'Saving...' : 'Save Profile'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
```

**Key API concepts:**

1. **Async/Await**: Handle asynchronous database operations
2. **Error Handling**: Always handle potential errors
3. **Loading States**: Show loading indicators during operations
4. **Type Safety**: Use TypeScript types from database schema

## Chapter 9: Real-time Features

Khem uses real-time subscriptions for instant messaging:

```typescript
// File: hooks/useMessages.ts
import { useState, useEffect } from 'react';
import { messagingService } from '@/services/MessagingService';
import { Message } from '@/types/database';

export function useMessages(conversationId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!conversationId) return;

    // Load initial messages
    loadMessages();

    // Subscribe to new messages
    const subscription = messagingService.subscribeToMessages(
      conversationId,
      (newMessage: Message) => {
        setMessages(prev => [...prev, newMessage]);
      }
    );

    // Cleanup subscription when component unmounts
    return () => {
      subscription.unsubscribe();
    };
  }, [conversationId]);

  const loadMessages = async () => {
    setLoading(true);
    const { messages: loadedMessages, error } = await messagingService.getMessages(conversationId);
    
    if (!error && loadedMessages) {
      setMessages(loadedMessages);
    }
    
    setLoading(false);
  };

  const sendMessage = async (content: string) => {
    const { message, error } = await messagingService.sendMessage(
      conversationId,
      user.id,
      content
    );

    if (error) {
      Alert.alert('Error', 'Failed to send message');
    }
    // Note: We don't add the message to state here because
    // the real-time subscription will handle it
  };

  return {
    messages,
    loading,
    sendMessage,
  };
}
```

**Real-time concepts:**

1. **Subscriptions**: Listen for database changes in real-time
2. **Cleanup**: Always unsubscribe to prevent memory leaks
3. **Optimistic Updates**: Sometimes update UI immediately, then sync with server

## Chapter 10: Building Your Own Features

Now let's walk through building a simple feature from scratch - a "Super Like" counter:

### Step 1: Define the Data Structure

```typescript
// File: types/SuperLike.ts
export interface SuperLike {
  id: string;
  from_profile_id: string;
  to_profile_id: string;
  created_at: string;
}

export interface SuperLikeCount {
  profile_id: string;
  count: number;
}
```

### Step 2: Create the Service

```typescript
// File: services/SuperLikeService.ts
import { supabase } from '@/lib/supabase';
import { SuperLike, SuperLikeCount } from '@/types/SuperLike';

class SuperLikeService {
  async getSuperLikeCount(profileId: string): Promise<{ count: number; error: Error | null }> {
    try {
      const { count, error } = await supabase
        .from('user_interactions')
        .select('*', { count: 'exact', head: true })
        .eq('to_profile_id', profileId)
        .eq('interaction_type', 'super_like');

      if (error) {
        return { count: 0, error };
      }

      return { count: count || 0, error: null };
    } catch (error) {
      return { count: 0, error: error as Error };
    }
  }

  async sendSuperLike(fromProfileId: string, toProfileId: string): Promise<{ success: boolean; error: Error | null }> {
    try {
      const { error } = await supabase
        .from('user_interactions')
        .insert({
          from_profile_id: fromProfileId,
          to_profile_id: toProfileId,
          interaction_type: 'super_like',
        });

      if (error) {
        return { success: false, error };
      }

      return { success: true, error: null };
    } catch (error) {
      return { success: false, error: error as Error };
    }
  }
}

export const superLikeService = new SuperLikeService();
```

### Step 3: Create a Custom Hook

```typescript
// File: hooks/useSuperLikes.ts
import { useState, useEffect } from 'react';
import { superLikeService } from '@/services/SuperLikeService';

export function useSuperLikes(profileId: string) {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profileId) {
      loadCount();
    }
  }, [profileId]);

  const loadCount = async () => {
    setLoading(true);
    const { count: superLikeCount, error } = await superLikeService.getSuperLikeCount(profileId);
    
    if (!error) {
      setCount(superLikeCount);
    }
    
    setLoading(false);
  };

  const sendSuperLike = async (toProfileId: string) => {
    const { success, error } = await superLikeService.sendSuperLike(profileId, toProfileId);
    
    if (success) {
      // Optimistically update the count
      setCount(prev => prev + 1);
    }
    
    return { success, error };
  };

  return {
    count,
    loading,
    sendSuperLike,
    refreshCount: loadCount,
  };
}
```

### Step 4: Create the UI Component

```typescript
// File: components/SuperLikeCounter.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Star } from 'lucide-react-native';
import { useSuperLikes } from '@/hooks/useSuperLikes';

interface SuperLikeCounterProps {
  profileId: string;
}

export function SuperLikeCounter({ profileId }: SuperLikeCounterProps) {
  const { count, loading } = useSuperLikes(profileId);

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Star size={20} color="#FFD700" fill="#FFD700" />
      <Text style={styles.count}>{count}</Text>
      <Text style={styles.label}>Super Likes</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    minWidth: 80,
  },
  count: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  label: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  loadingText: {
    fontSize: 12,
    color: '#999',
  },
});
```

### Step 5: Use the Component

```typescript
// File: screens/ProfileScreen.tsx
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SuperLikeCounter } from '@/components/SuperLikeCounter';
import { useAuth } from '@/hooks/useAuth';

export default function ProfileScreen() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Other profile content */}
      
      <SuperLikeCounter profileId={user.id} />
      
      {/* More profile content */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
});
```

## Summary: Key Learning Points

### React Native Fundamentals
1. **Components**: Building blocks of your app
2. **Props**: How components communicate
3. **State**: How components remember things
4. **Effects**: How components respond to changes
5. **Navigation**: How users move between screens

### TypeScript Benefits
1. **Type Safety**: Catch errors before they happen
2. **Better IDE Support**: Autocomplete and error detection
3. **Self-Documenting Code**: Types serve as documentation
4. **Refactoring Confidence**: Change code safely

### Architecture Patterns
1. **Service Layer**: Separate business logic from UI
2. **Custom Hooks**: Reusable stateful logic
3. **Type Definitions**: Shared data structures
4. **Error Handling**: Consistent error management

### Best Practices
1. **Start Simple**: Build one feature at a time
2. **Type Everything**: Use TypeScript types consistently
3. **Handle Errors**: Always plan for things to go wrong
4. **Test Early**: Write tests as you build features
5. **Keep Learning**: React Native and TypeScript are constantly evolving

### Next Steps for Learning
1. **Practice**: Build small apps to reinforce concepts
2. **Read Documentation**: Official docs are your best friend
3. **Join Communities**: React Native and TypeScript have great communities
4. **Build Real Projects**: Nothing beats hands-on experience

Remember: Building apps like Khem takes time and practice. Start with simple features and gradually work your way up to more complex functionality. The most important thing is to understand the fundamentals before moving to advanced topics.