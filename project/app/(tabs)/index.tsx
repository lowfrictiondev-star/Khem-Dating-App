import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SwipeCard } from '@/components/SwipeCard';
import { ProximityMatchCard } from '@/components/ProximityMatchCard';
import { mockUsers } from '@/data/mockUsers';
import { User } from '@/types/User';
import { useProximityMatching } from '@/hooks/useProximityMatching';
import { Zap, Users, Settings, MapPin, Bluetooth, Wifi, Radar } from 'lucide-react-native';
import { colors } from '@/theme/colors';

const { width: screenWidth } = Dimensions.get('window');

export default function DiscoverScreen() {
  const users: User[] = __DEV__ && Platform.OS !== 'web' ? mockUsers : [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showProximityMatches, setShowProximityMatches] = useState(true);
  const position = useRef(new Animated.ValueXY()).current;
  const rotation = useRef(new Animated.Value(0)).current;

  const {
    proximityMatches,
    isTracking,
    permissionsGranted,
    bluetoothStatus,
    isDemoMode,
  } = useProximityMatching();

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        position.setValue({ x: gesture.dx, y: gesture.dy });
        rotation.setValue(gesture.dx / 10);
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > 120) {
          handleLike();
        } else if (gesture.dx < -120) {
          handlePass();
        } else {
          Animated.parallel([
            Animated.spring(position, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: false,
            }),
            Animated.spring(rotation, {
              toValue: 0,
              useNativeDriver: false,
            }),
          ]).start();
        }
      },
    })
  ).current;

  const handleLike = () => {
    animateSwipe(screenWidth + 100, () => {
      nextCard();
    });
  };

  const handlePass = () => {
    animateSwipe(-screenWidth - 100, () => {
      nextCard();
    });
  };

  const handleSuperLike = () => {
    Animated.timing(position, {
      toValue: { x: 0, y: -screenWidth },
      duration: 300,
      useNativeDriver: false,
    }).start(() => {
      nextCard();
    });
  };

  const animateSwipe = (toValueX: number, callback: () => void) => {
    Animated.timing(position, {
      toValue: { x: toValueX, y: 0 },
      duration: 300,
      useNativeDriver: false,
    }).start(callback);
  };

  const nextCard = () => {
    if (currentIndex < users.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
    position.setValue({ x: 0, y: 0 });
    rotation.setValue(0);
  };

  const getCardStyle = (index: number) => {
    if (index === currentIndex) {
      const rotate = rotation.interpolate({
        inputRange: [-10, 0, 10],
        outputRange: ['-8deg', '0deg', '8deg'],
      });

      return {
        transform: [
          { translateX: position.x },
          { translateY: position.y },
          { rotate },
        ],
        zIndex: 10,
      };
    } else if (index === currentIndex + 1) {
      return {
        transform: [{ scale: 0.95 }],
        zIndex: 5,
      };
    } else if (index === currentIndex + 2) {
      return {
        transform: [{ scale: 0.9 }],
        zIndex: 1,
      };
    }
    return {
      opacity: 0,
      zIndex: 0,
    };
  };

  const handleProximityMatchPress = (match: any) => {
    console.log('Proximity match pressed:', match.name);
  };

  const getTrackingStatusIcon = () => {
    if (!permissionsGranted) return <Settings size={16} color="white" />;
    if (Platform.OS === 'web') return <Wifi size={16} color="white" />;
    if (bluetoothStatus.isScanning || bluetoothStatus.isAdvertising) {
      return <Bluetooth size={16} color="white" />;
    }
    return <MapPin size={16} color="white" />;
  };

  const getTrackingStatusText = () => {
    if (isDemoMode) return 'Sample scenarios (not live tracking)';
    if (!permissionsGranted) return 'Permissions Required';
    if (Platform.OS === 'web') return 'Web Mode (GPS Only)';
    if (bluetoothStatus.isScanning && bluetoothStatus.isAdvertising) {
      return `BLE Active (${bluetoothStatus.activeDevices} devices)`;
    }
    if (bluetoothStatus.isScanning) return 'BLE Scanning';
    if (bluetoothStatus.isAdvertising) return 'BLE Advertising';
    if (isTracking) return 'GPS Tracking';
    return 'Tracking Inactive';
  };

  const getDetectionMethods = () => {
    const methods = [];
    
    if (Platform.OS !== 'web') {
      if (bluetoothStatus.isScanning || bluetoothStatus.isAdvertising) {
        methods.push({
          icon: <Bluetooth size={14} color="white" />,
          label: 'BLE',
          active: true,
          color: '#4CAF50'
        });
      }
    }
    
    if (isTracking) {
      methods.push({
        icon: <MapPin size={14} color="white" />,
        label: 'GPS',
        active: true,
        color: '#2196F3'
      });
    }
    
    if (methods.length > 1) {
      methods.push({
        icon: <Radar size={14} color="white" />,
        label: 'HYBRID',
        active: true,
        color: '#FF9800'
      });
    }
    
    return methods;
  };

  if (showProximityMatches && proximityMatches.length > 0) {
    return (
      <LinearGradient
        colors={colors.gradient.hero}
        style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Zap size={24} color="white" />
              <Text style={styles.title}>{isDemoMode ? 'Sample Smart Matches' : 'Khem Smart Matches'}</Text>
            </View>
            <TouchableOpacity 
              style={styles.toggleButton}
              onPress={() => setShowProximityMatches(false)}>
              <Users size={20} color="white" />
            </TouchableOpacity>
          </View>

          <View style={styles.statusBar}>
            <View style={styles.statusItem}>
              {getTrackingStatusIcon()}
              <Text style={styles.statusText}>
                {getTrackingStatusText()}
              </Text>
            </View>
            <Text style={styles.matchCount}>
              {proximityMatches.length} proximity matches
            </Text>
          </View>

          {/* Detection Methods Indicator */}
          <View style={styles.detectionMethodsContainer}>
            <Text style={styles.detectionMethodsLabel}>Detection Methods:</Text>
            <View style={styles.detectionMethods}>
              {getDetectionMethods().map((method, index) => (
                <View 
                  key={index} 
                  style={[styles.detectionMethod, { backgroundColor: method.color }]}
                >
                  {method.icon}
                  <Text style={styles.detectionMethodText}>{method.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <ScrollView 
            style={styles.proximityMatchesList}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.proximityMatchesContent}>
            {proximityMatches.map((match) => (
              <ProximityMatchCard
                key={match.id}
                match={match}
                onPress={() => handleProximityMatchPress(match)}
              />
            ))}
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (currentIndex >= users.length) {
    return (
      <LinearGradient
        colors={colors.gradient.hero}
        style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.noMoreCards}>
            <Text style={styles.noMoreCardsText}>No more profiles!</Text>
            <Text style={styles.noMoreCardsSubtext}>Check back later for new matches</Text>
            {proximityMatches.length > 0 && (
              <TouchableOpacity 
                style={styles.proximityButton}
                onPress={() => setShowProximityMatches(true)}>
                <Zap size={20} color="white" />
                <Text style={styles.proximityButtonText}>
                  View {proximityMatches.length} Khem Smart Matches
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>Discover</Text>
          </View>
          <View style={styles.headerRight}>
            {proximityMatches.length > 0 && (
              <TouchableOpacity 
                style={styles.smartMatchButton}
                onPress={() => setShowProximityMatches(true)}>
                <Zap size={20} color="white" />
                <Text style={styles.smartMatchCount}>{proximityMatches.length}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.statusBar}>
          <View style={styles.statusItem}>
            {getTrackingStatusIcon()}
            <Text style={styles.statusText}>
              {getTrackingStatusText()}
            </Text>
          </View>
          {Platform.OS !== 'web' && bluetoothStatus.activeDevices > 0 && (
            <Text style={styles.deviceCount}>
              {bluetoothStatus.activeDevices} nearby devices
            </Text>
          )}
        </View>

        {/* Detection Methods Indicator for Regular Discovery */}
        <View style={styles.detectionMethodsContainer}>
          <View style={styles.detectionMethods}>
            {getDetectionMethods().map((method, index) => (
              <View 
                key={index} 
                style={[styles.detectionMethod, { backgroundColor: method.color }]}
              >
                {method.icon}
                <Text style={styles.detectionMethodText}>{method.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {!permissionsGranted && (
          <View style={styles.permissionBanner}>
            <Text style={styles.permissionText}>
              {isDemoMode
                ? 'These sample matches demonstrate the experience; live proximity matching is not enabled yet.'
                : 'Live proximity matching is not enabled on this build.'}
            </Text>
          </View>
        )}

        <View style={styles.cardContainer}>
          {users.slice(currentIndex, currentIndex + 3).map((user, index) => {
            const actualIndex = currentIndex + index;
            return (
              <Animated.View
                key={user.id}
                style={[styles.card, getCardStyle(actualIndex)]}
                {...(actualIndex === currentIndex ? panResponder.panHandlers : {})}>
                <SwipeCard
                  user={user}
                  onLike={handleLike}
                  onPass={handlePass}
                  onSuperLike={handleSuperLike}
                />
              </Animated.View>
            );
          })}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginLeft: 8,
  },
  toggleButton: {
    padding: 8,
  },
  smartMatchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  smartMatchCount: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Bold',
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  matchCount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  deviceCount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  detectionMethodsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  detectionMethodsLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    marginBottom: 6,
  },
  detectionMethods: {
    flexDirection: 'row',
    gap: 8,
  },
  detectionMethod: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  detectionMethodText: {
    color: 'white',
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  permissionBanner: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 12,
  },
  permissionText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
  },
  cardContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    position: 'absolute',
  },
  proximityMatchesList: {
    flex: 1,
  },
  proximityMatchesContent: {
    padding: 20,
  },
  noMoreCards: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  noMoreCardsText: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 8,
  },
  noMoreCardsSubtext: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginBottom: 20,
  },
  proximityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
  },
  proximityButtonText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
  },
});