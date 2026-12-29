import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Alert,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bug, Download, Trash2, RefreshCw, Smartphone, Wifi } from 'lucide-react-native';
import { remoteLogger } from '@/services/RemoteLoggingService';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { colors } from '@/theme/colors';

export default function DebugScreen() {
  const [logs, setLogs] = useState(remoteLogger.getLogs());
  const [refreshing, setRefreshing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'testing' | 'connected' | 'failed'>('testing');
  const { user, loading } = useAuth();

  useEffect(() => {
    testConnection();
    const interval = setInterval(() => {
      setLogs(remoteLogger.getLogs());
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const testConnection = async () => {
    setConnectionStatus('testing');
    if (!supabase) {
      remoteLogger.error('Debug: Supabase is not configured');
      setConnectionStatus('failed');
      return;
    }

    try {
      const { error } = await supabase.from('profiles').select('count').limit(1);
      if (error) {
        remoteLogger.error('Debug: Supabase connection failed', error);
        setConnectionStatus('failed');
      } else {
        remoteLogger.info('Debug: Supabase connection successful');
        setConnectionStatus('connected');
      }
    } catch (error) {
      remoteLogger.error('Debug: Connection test threw error', error);
      setConnectionStatus('failed');
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await testConnection();
    setLogs(remoteLogger.getLogs());
    setRefreshing(false);
  };

  const handleExportLogs = async () => {
    try {
      const logString = await remoteLogger.exportLogs();

      if (Share.share) {
        await Share.share({
          message: logString,
          title: 'Khem App Debug Logs',
        });
      } else {
        // Fallback for platforms without Share API
        Alert.alert(
          'Debug Logs',
          'Logs exported to console. Check browser developer tools.',
          [{ text: 'OK' }]
        );
        console.log('=== EXPORTED LOGS ===');
        console.log(logString);
        console.log('=== END LOGS ===');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export logs');
    }
  };

  const handleClearLogs = () => {
    Alert.alert(
      'Clear Logs',
      'Are you sure you want to clear all debug logs?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            remoteLogger.clearLogs();
            setLogs([]);
          },
        },
      ]
    );
  };

  const getConnectionStatusColor = () => {
    switch (connectionStatus) {
      case 'connected': return '#4CAF50';
      case 'failed': return '#F44336';
      default: return '#FF9800';
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionStatus) {
      case 'connected': return 'Connected';
      case 'failed': return 'Failed';
      default: return 'Testing...';
    }
  };

  return (
    <LinearGradient
      colors={colors.gradient.hero}
      style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Bug size={24} color="white" />
            <Text style={styles.title}>Debug Console</Text>
          </View>
          <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton}>
            <RefreshCw size={20} color="white" />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          {/* Status Cards */}
          <View style={styles.statusGrid}>
            <View style={styles.statusCard}>
              <View style={styles.statusHeader}>
                <Wifi size={16} color={getConnectionStatusColor()} />
                <Text style={styles.statusTitle}>Supabase</Text>
              </View>
              <Text style={[styles.statusValue, { color: getConnectionStatusColor() }]}>
                {getConnectionStatusText()}
              </Text>
            </View>

            <View style={styles.statusCard}>
              <View style={styles.statusHeader}>
                <Smartphone size={16} color="#666" />
                <Text style={styles.statusTitle}>Auth</Text>
              </View>
              <Text style={[styles.statusValue, { color: user ? '#4CAF50' : '#F44336' }]}>
                {loading ? 'Loading...' : user ? 'Signed In' : 'Signed Out'}
              </Text>
            </View>
          </View>

          {/* User Info */}
          {user && (
            <View style={styles.userInfoCard}>
              <Text style={styles.userInfoTitle}>Current User</Text>
              <Text style={styles.userInfoText}>Email: {user.email}</Text>
              <Text style={styles.userInfoText}>ID: {user.id}</Text>
              <Text style={styles.userInfoText}>Profile: {user.profile ? 'Loaded' : 'Missing'}</Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.actionButton} onPress={handleExportLogs}>
              <Download size={16} color={colors.accent} />
              <Text style={styles.actionButtonText}>Export Logs</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={handleClearLogs}>
              <Trash2 size={16} color={colors.accent} />
              <Text style={styles.actionButtonText}>Clear Logs</Text>
            </TouchableOpacity>
          </View>

          {/* Logs */}
          <View style={styles.logsSection}>
            <Text style={styles.logsTitle}>Debug Logs ({logs.length})</Text>
            <ScrollView
              style={styles.logsList}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
              }>
              {logs.length === 0 ? (
                <Text style={styles.noLogsText}>No logs yet. Try signing in or performing actions.</Text>
              ) : (
                logs.slice().reverse().map((log, index) => (
                  <View key={index} style={[styles.logEntry, styles[`log${log.level}`]]}>
                    <View style={styles.logHeader}>
                      <Text style={styles.logLevel}>{log.level.toUpperCase()}</Text>
                      <Text style={styles.logTime}>
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </Text>
                    </View>
                    <Text style={styles.logMessage}>{log.message}</Text>
                    {log.data && (
                      <Text style={styles.logData}>
                        {typeof log.data === 'string' ? log.data : JSON.stringify(log.data, null, 2)}
                      </Text>
                    )}
                  </View>
                ))
              )}
            </ScrollView>
          </View>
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
  title: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginLeft: 8,
  },
  refreshButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 20,
  },
  statusGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  statusCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#666',
    marginLeft: 6,
  },
  statusValue: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
  },
  userInfoCard: {
    backgroundColor: '#e3f2fd',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  userInfoTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#1976d2',
    marginBottom: 8,
  },
  userInfoText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#333',
    marginBottom: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
    gap: 6,
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: colors.accent,
  },
  logsSection: {
    flex: 1,
  },
  logsTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 12,
  },
  logsList: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
  },
  noLogsText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
    marginTop: 20,
  },
  logEntry: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  loginfo: {
    borderLeftColor: '#2196F3',
  },
  logwarn: {
    borderLeftColor: '#FF9800',
  },
  logerror: {
    borderLeftColor: '#F44336',
  },
  logdebug: {
    borderLeftColor: '#9C27B0',
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  logLevel: {
    fontSize: 12,
    fontFamily: 'Inter-Bold',
    color: '#666',
  },
  logTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
  },
  logMessage: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#333',
    marginBottom: 4,
  },
  logData: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#666',
    backgroundColor: '#f5f5f5',
    padding: 8,
    borderRadius: 4,
  },
});
