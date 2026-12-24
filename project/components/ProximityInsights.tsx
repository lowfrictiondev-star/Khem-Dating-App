import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Clock, Zap, TrendingUp } from 'lucide-react-native';
import { ProximityScore } from '@/services/ProximityService';

interface ProximityInsightsProps {
  scores: ProximityScore[];
}

export function ProximityInsights({ scores }: ProximityInsightsProps) {
  const totalEncounters = scores.reduce((sum, score) => sum + score.totalEncounters, 0);
  const averageScore = scores.length > 0 ? scores.reduce((sum, score) => sum + score.score, 0) / scores.length : 0;
  const topScore = scores.length > 0 ? Math.max(...scores.map(s => s.score)) : 0;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Proximity Insights</Text>
      
      {/* Overview Stats */}
      <View style={styles.statsGrid}>
        <LinearGradient
          colors={['#4CAF50', '#45A049']}
          style={styles.statCard}>
          <Zap size={24} color="white" />
          <Text style={styles.statNumber}>{totalEncounters}</Text>
          <Text style={styles.statLabel}>Total Encounters</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#2196F3', '#1976D2']}
          style={styles.statCard}>
          <TrendingUp size={24} color="white" />
          <Text style={styles.statNumber}>{Math.round(averageScore)}</Text>
          <Text style={styles.statLabel}>Avg Match Score</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#FF9800', '#F57C00']}
          style={styles.statCard}>
          <MapPin size={24} color="white" />
          <Text style={styles.statNumber}>{scores.length}</Text>
          <Text style={styles.statLabel}>Unique People</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#9C27B0', '#7B1FA2']}
          style={styles.statCard}>
          <Clock size={24} color="white" />
          <Text style={styles.statNumber}>{Math.round(topScore)}</Text>
          <Text style={styles.statLabel}>Top Score</Text>
        </LinearGradient>
      </View>

      {/* Detailed Breakdown */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Encounters</Text>
        {scores.slice(0, 5).map((score, index) => (
          <View key={score.userId} style={styles.encounterCard}>
            <View style={styles.encounterHeader}>
              <Text style={styles.encounterRank}>#{index + 1}</Text>
              <Text style={styles.encounterScore}>{Math.round(score.score)}</Text>
            </View>
            
            <View style={styles.encounterDetails}>
              <View style={styles.encounterStat}>
                <Text style={styles.encounterStatNumber}>{score.totalEncounters}</Text>
                <Text style={styles.encounterStatLabel}>encounters</Text>
              </View>
              
              <View style={styles.encounterStat}>
                <Text style={styles.encounterStatNumber}>{Math.round(score.averageDistance)}m</Text>
                <Text style={styles.encounterStatLabel}>avg distance</Text>
              </View>
              
              <View style={styles.encounterStat}>
                <Text style={styles.encounterStatNumber}>
                  {Math.round((Date.now() - score.lastEncounter.getTime()) / (1000 * 60 * 60))}h
                </Text>
                <Text style={styles.encounterStatLabel}>ago</Text>
              </View>
            </View>

            <View style={styles.scoreBreakdown}>
              <View style={styles.scoreBar}>
                <View style={styles.scoreBarLabel}>
                  <Text style={styles.scoreBarText}>Frequency</Text>
                  <Text style={styles.scoreBarValue}>{Math.round(score.frequencyScore)}</Text>
                </View>
                <View style={styles.scoreBarTrack}>
                  <View 
                    style={[styles.scoreBarFill, { width: `${score.frequencyScore}%`, backgroundColor: '#4CAF50' }]} 
                  />
                </View>
              </View>

              <View style={styles.scoreBar}>
                <View style={styles.scoreBarLabel}>
                  <Text style={styles.scoreBarText}>Proximity</Text>
                  <Text style={styles.scoreBarValue}>{Math.round(score.proximityScore)}</Text>
                </View>
                <View style={styles.scoreBarTrack}>
                  <View 
                    style={[styles.scoreBarFill, { width: `${score.proximityScore}%`, backgroundColor: '#2196F3' }]} 
                  />
                </View>
              </View>

              <View style={styles.scoreBar}>
                <View style={styles.scoreBarLabel}>
                  <Text style={styles.scoreBarText}>Recency</Text>
                  <Text style={styles.scoreBarValue}>{Math.round(score.recencyScore)}</Text>
                </View>
                <View style={styles.scoreBarTrack}>
                  <View 
                    style={[styles.scoreBarFill, { width: `${score.recencyScore}%`, backgroundColor: '#FF9800' }]} 
                  />
                </View>
              </View>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 30,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    minHeight: 100,
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 16,
  },
  encounterCard: {
    backgroundColor: '#f8f8f8',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  encounterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  encounterRank: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#666',
  },
  encounterScore: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#FF4458',
  },
  encounterDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  encounterStat: {
    alignItems: 'center',
  },
  encounterStatNumber: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
  },
  encounterStatLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  scoreBreakdown: {
    gap: 8,
  },
  scoreBar: {
    
  },
  scoreBarLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  scoreBarText: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  scoreBarValue: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    color: '#333',
  },
  scoreBarTrack: {
    height: 6,
    backgroundColor: '#e0e0e0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: 3,
  },
});