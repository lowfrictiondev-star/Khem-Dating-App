import React, { useState, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Dimensions,
  Animated,
  PanResponder,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EncounterInsightCard } from '@/components/EncounterInsightCard';
import { useProximityMatching } from '@/hooks/useProximityMatching';
import { mockUsers } from '@/data/mockUsers';
import { ChartBar as BarChart3, Zap, TrendingUp, MapPin, Clock, Bluetooth, Wifi, Radar } from 'lucide-react-native';
import { colors } from '@/theme/colors';

const { height: screenHeight } = Dimensions.get('window');

export default function InsightsScreen() {
  const { proximityMatches } = useProximityMatching();
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  
  const proximityScores = proximityMatches.map(match => match.proximityScore);
  const totalEncounters = proximityScores.reduce((sum, score) => sum + score.totalEncounters, 0);
  const averageScore = proximityScores.length > 0 ? proximityScores.reduce((sum, score) => sum + score.score, 0) / proximityScores.length : 0;
  const topScore = proximityScores.length > 0 ? Math.max(...proximityScores.map(s => s.score)) : 0;

  // Calculate method distribution
  const methodStats = proximityMatches.reduce((acc, match) => {
    acc[match.encounterMethod] = (acc[match.encounterMethod] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dy) > 10;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy < 0) { // Only allow upward swipes
          translateY.setValue(gestureState.dy);
          const opacityValue = Math.max(0, 1 + gestureState.dy / 200);
          opacity.setValue(opacityValue);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy < -100 && currentCardIndex < proximityScores.length - 1) {
          // Swipe up to next card
          animateToNextCard();
        } else {
          // Snap back
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
            }),
            Animated.spring(opacity, {
              toValue: 1,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    })
  ).current;

  const animateToNextCard = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -screenHeight,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setCurrentCardIndex(prev => prev + 1);
      translateY.setValue(0);
      opacity.setValue(1);
    });
  };

  const getCurrentUser = () => {
    if (proximityScores.length === 0) return null;
    const currentScore = proximityScores[currentCardIndex];
    return mockUsers.find(user => user.id === currentScore.userId) || null;
  };

  const currentUser = getCurrentUser();

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Fixed Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <BarChart3 size={24} color="white" />
            <Text style={styles.title}>Khem Insights</Text>
          </View>
        </View>

        {/* Fixed Stats Grid */}
        <View style={styles.statsContainer}>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Zap size={20} color="white" />
              <Text style={styles.statNumber}>{totalEncounters}</Text>
              <Text style={styles.statLabel}>Total Encounters</Text>
            </View>

            <View style={styles.statCard}>
              <TrendingUp size={20} color="white" />
              <Text style={styles.statNumber}>{Math.round(averageScore)}</Text>
              <Text style={styles.statLabel}>Avg Match Score</Text>
            </View>

            <View style={styles.statCard}>
              <MapPin size={20} color="white" />
              <Text style={styles.statNumber}>{proximityScores.length}</Text>
              <Text style={styles.statLabel}>Unique People</Text>
            </View>

            <View style={styles.statCard}>
              <Clock size={20} color="white" />
              <Text style={styles.statNumber}>{Math.round(topScore)}</Text>
              <Text style={styles.statLabel}>Top Score</Text>
            </View>
          </View>

          {/* Detection Methods Stats */}
          <View style={styles.methodStatsContainer}>
            <Text style={styles.methodStatsTitle}>Detection Methods</Text>
            <View style={styles.methodStats}>
              {methodStats.gps && (
                <View style={styles.methodStat}>
                  <Wifi size={16} color="white" />
                  <Text style={styles.methodStatText}>GPS: {methodStats.gps}</Text>
                </View>
              )}
              {methodStats.bluetooth && (
                <View style={styles.methodStat}>
                  <Bluetooth size={16} color="white" />
                  <Text style={styles.methodStatText}>BLE: {methodStats.bluetooth}</Text>
                </View>
              )}
              {methodStats.both && (
                <View style={styles.methodStat}>
                  <Radar size={16} color="white" />
                  <Text style={styles.methodStatText}>Hybrid: {methodStats.both}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Scrollable Cards Section */}
        <View style={styles.cardsContainer}>
          {proximityScores.length > 0 && currentUser ? (
            <View style={styles.cardWrapper}>
              <Text style={styles.cardCounter}>
                {currentCardIndex + 1} of {proximityScores.length}
              </Text>
              
              <Animated.View
                style={[
                  styles.cardContainer,
                  {
                    transform: [{ translateY }],
                    opacity,
                  },
                ]}
                {...panResponder.panHandlers}>
                <EncounterInsightCard
                  score={proximityScores[currentCardIndex]}
                  user={currentUser}
                />
              </Animated.View>

              {currentCardIndex < proximityScores.length - 1 && (
                <Text style={styles.swipeHint}>Swipe up for next encounter</Text>
              )}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <BarChart3 size={64} color="rgba(255,255,255,0.6)" />
              <Text style={styles.emptyTitle}>No Data Yet</Text>
              <Text style={styles.emptySubtext}>
                Start exploring to see your Khem proximity insights and matching patterns
              </Text>
            </View>
          )}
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
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginLeft: 8,
  },
  statsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    minHeight: 80,
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginTop: 6,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  methodStatsContainer: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    padding: 16,
    borderRadius: 16,
  },
  methodStatsTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 12,
  },
  methodStats: {
    flexDirection: 'row',
    gap: 16,
  },
  methodStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  methodStatText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: 'white',
  },
  cardsContainer: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingTop: 20,
  },
  cardWrapper: {
    flex: 1,
    alignItems: 'center',
  },
  cardCounter: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginBottom: 10,
  },
  cardContainer: {
    flex: 1,
    justifyContent: 'center',
    width: '100%',
  },
  swipeHint: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
});