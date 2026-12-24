import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Heart, MessageCircle, Zap, Settings, Check, X } from 'lucide-react-native';
import { notificationService } from '@/services/NotificationService';
import { NotificationSettings } from '@/types/User';
import { colors } from '@/theme/colors';

interface NotificationItem {
  id: string;
  type: 'match' | 'message' | 'proximity' | 'general';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  data?: any;
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [settings, setSettings] = useState<NotificationSettings>({
    newMatches: true,
    newMessages: true,
    proximityAlerts: true,
    pushEnabled: true,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotifications();
    loadSettings();
  }, []);

  const loadNotifications = async () => {
    // Mock notifications for demo
    const mockNotifications: NotificationItem[] = [
      {
        id: '1',
        type: 'match',
        title: '🎉 New Match!',
        message: 'You and Emma liked each other!',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
        read: false,
      },
      {
        id: '2',
        type: 'message',
        title: '💬 New Message',
        message: 'Sophia: Hey! Thanks for the match. How\'s your day going?',
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
        read: false,
      },
      {
        id: '3',
        type: 'proximity',
        title: '⚡ Khem Smart Matches',
        message: '3 potential matches nearby at Central Park',
        timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
        read: true,
      },
      {
        id: '4',
        type: 'message',
        title: '💬 New Message',
        message: 'Olivia: Your art is incredible! Do you have a gallery?',
        timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
        read: true,
      },
      {
        id: '5',
        type: 'match',
        title: '🎉 New Match!',
        message: 'You and Isabella liked each other!',
        timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        read: true,
      },
    ];

    setNotifications(mockNotifications);
    setLoading(false);
  };

  const loadSettings = () => {
    const currentSettings = notificationService.getNotificationSettings();
    setSettings(currentSettings);
  };

  const markAsRead = (notificationId: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === notificationId
          ? { ...notification, read: true }
          : notification
      )
    );
  };

  const markAllAsRead = () => {
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, read: true }))
    );
  };

  const deleteNotification = (notificationId: string) => {
    setNotifications(prev =>
      prev.filter(notification => notification.id !== notificationId)
    );
  };

  const updateSetting = (key: keyof NotificationSettings, value: boolean) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    notificationService.updateNotificationSettings(newSettings);
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'match':
        return <Heart size={20} color={colors.accent} />;
      case 'message':
        return <MessageCircle size={20} color="#2196F3" />;
      case 'proximity':
        return <Zap size={20} color="#FF9800" />;
      default:
        return <Bell size={20} color="#666" />;
    }
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
      return `${diffInMinutes}m ago`;
    }
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  if (loading) {
    return (
      <LinearGradient
        colors={colors.gradient.hero}
        style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading notifications...</Text>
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
            <Bell size={24} color="white" />
            <Text style={styles.title}>Notifications</Text>
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadCount}>{unreadCount}</Text>
              </View>
            )}
          </View>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllAsRead} style={styles.markAllButton}>
              <Check size={20} color="white" />
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.content}>
          {/* Notification Settings */}
          <View style={styles.settingsSection}>
            <Text style={styles.sectionTitle}>Notification Settings</Text>
            
            <View style={styles.settingsList}>
              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Heart size={18} color={colors.accent} />
                  <Text style={styles.settingText}>New Matches</Text>
                </View>
                <Switch
                  value={settings.newMatches}
                  onValueChange={(value) => updateSetting('newMatches', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <MessageCircle size={18} color="#2196F3" />
                  <Text style={styles.settingText}>New Messages</Text>
                </View>
                <Switch
                  value={settings.newMessages}
                  onValueChange={(value) => updateSetting('newMessages', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Zap size={18} color="#FF9800" />
                  <Text style={styles.settingText}>Smart Match Alerts</Text>
                </View>
                <Switch
                  value={settings.proximityAlerts}
                  onValueChange={(value) => updateSetting('proximityAlerts', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>

              <View style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Bell size={18} color="#4CAF50" />
                  <Text style={styles.settingText}>Push Notifications</Text>
                </View>
                <Switch
                  value={settings.pushEnabled}
                  onValueChange={(value) => updateSetting('pushEnabled', value)}
                  trackColor={{ false: '#ddd', true: colors.accent }}
                  thumbColor="white"
                />
              </View>
            </View>
          </View>

          {/* Notifications List */}
          <ScrollView style={styles.notificationsList} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionTitle}>Recent Notifications</Text>
            
            {notifications.length > 0 ? (
              notifications.map((notification) => (
                <TouchableOpacity
                  key={notification.id}
                  style={[
                    styles.notificationItem,
                    !notification.read && styles.unreadNotification,
                  ]}
                  onPress={() => markAsRead(notification.id)}>
                  
                  <View style={styles.notificationContent}>
                    <View style={styles.notificationHeader}>
                      <View style={styles.notificationLeft}>
                        {getNotificationIcon(notification.type)}
                        <Text style={styles.notificationTitle}>{notification.title}</Text>
                      </View>
                      <View style={styles.notificationRight}>
                        <Text style={styles.notificationTime}>
                          {formatTime(notification.timestamp)}
                        </Text>
                        <TouchableOpacity
                          onPress={() => deleteNotification(notification.id)}
                          style={styles.deleteButton}>
                          <X size={16} color="#999" />
                        </TouchableOpacity>
                      </View>
                    </View>
                    
                    <Text style={styles.notificationMessage}>{notification.message}</Text>
                    
                    {!notification.read && <View style={styles.unreadDot} />}
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Bell size={48} color="#ccc" />
                <Text style={styles.emptyTitle}>No notifications yet</Text>
                <Text style={styles.emptySubtext}>
                  You'll see notifications for matches, messages, and proximity alerts here
                </Text>
              </View>
            )}
          </ScrollView>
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
    position: 'relative',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginLeft: 8,
  },
  unreadBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: colors.accent,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  unreadCount: {
    color: 'white',
    fontSize: 12,
    fontFamily: 'Inter-Bold',
  },
  markAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  markAllText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  content: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  settingsSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 16,
  },
  settingsList: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#333',
    marginLeft: 12,
  },
  notificationsList: {
    flex: 1,
    padding: 20,
  },
  notificationItem: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    position: 'relative',
  },
  unreadNotification: {
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
  },
  notificationContent: {
    
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  notificationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginLeft: 8,
    flex: 1,
  },
  notificationRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notificationTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
  },
  deleteButton: {
    padding: 4,
  },
  notificationMessage: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    lineHeight: 20,
  },
  unreadDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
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
    paddingHorizontal: 40,
  },
});