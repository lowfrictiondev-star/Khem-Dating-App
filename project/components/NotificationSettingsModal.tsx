import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Switch,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Bell, Heart, MessageCircle, Zap } from 'lucide-react-native';
import { NotificationSettings } from '@/types/User';
import { notificationService } from '@/services/NotificationService';
import { colors } from '@/theme/colors';

interface NotificationSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  notificationSettings: NotificationSettings;
  onSave: (settings: NotificationSettings) => void;
}

export function NotificationSettingsModal({
  visible,
  onClose,
  notificationSettings,
  onSave,
}: NotificationSettingsModalProps) {
  const [settings, setSettings] = useState<NotificationSettings>(notificationSettings);

  useEffect(() => {
    setSettings(notificationSettings);
  }, [notificationSettings]);

  const handleSave = () => {
    notificationService.updateNotificationSettings(settings);
    onSave(settings);
    onClose();
  };

  const testNotification = async (type: 'match' | 'message' | 'proximity') => {
    switch (type) {
      case 'match':
        await notificationService.sendMatchNotification('Emma');
        break;
      case 'message':
        await notificationService.sendMessageNotification('Sophia', 'Hey! How are you?');
        break;
      case 'proximity':
        await notificationService.sendProximityNotification(3, 'Central Park');
        break;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Notification Settings</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X size={24} color="#333" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Push Notifications */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Bell size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>Push Notifications</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Allow Khem to send you push notifications
            </Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Enable push notifications</Text>
              <Switch
                value={settings.pushEnabled}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, pushEnabled: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
              />
            </View>
          </View>

          {/* New Matches */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Heart size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>New Matches</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Get notified when someone likes you back
            </Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>New match notifications</Text>
              <Switch
                value={settings.newMatches}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, newMatches: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
                disabled={!settings.pushEnabled}
              />
            </View>
            {settings.newMatches && settings.pushEnabled && (
              <TouchableOpacity
                style={styles.testButton}
                onPress={() => testNotification('match')}>
                <Text style={styles.testButtonText}>Test Notification</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* New Messages */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MessageCircle size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>New Messages</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Get notified when you receive new messages
            </Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Message notifications</Text>
              <Switch
                value={settings.newMessages}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, newMessages: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
                disabled={!settings.pushEnabled}
              />
            </View>
            {settings.newMessages && settings.pushEnabled && (
              <TouchableOpacity
                style={styles.testButton}
                onPress={() => testNotification('message')}>
                <Text style={styles.testButtonText}>Test Notification</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Proximity Alerts */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Zap size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>Smart Match Alerts</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Get notified when potential matches are nearby
            </Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Proximity alerts</Text>
              <Switch
                value={settings.proximityAlerts}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, proximityAlerts: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
                disabled={!settings.pushEnabled}
              />
            </View>
            {settings.proximityAlerts && settings.pushEnabled && (
              <TouchableOpacity
                style={styles.testButton}
                onPress={() => testNotification('proximity')}>
                <Text style={styles.testButtonText}>Test Notification</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Notification Info */}
          <View style={styles.infoSection}>
            <Text style={styles.infoTitle}>About Notifications</Text>
            <Text style={styles.infoText}>
              • Notifications help you stay connected with your matches{'\n'}
              • You can disable specific types of notifications{'\n'}
              • All notifications respect your privacy settings{'\n'}
              • You can change these settings anytime
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Text style={styles.saveButtonText}>Save Settings</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  title: {
    fontSize: 20,
    fontFamily: 'Inter-Bold',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginLeft: 8,
  },
  sectionDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    lineHeight: 20,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  settingLabel: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#333',
    flex: 1,
  },
  testButton: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
    marginTop: 12,
  },
  testButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: colors.accent,
  },
  infoSection: {
    paddingVertical: 24,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginVertical: 20,
  },
  infoTitle: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#666',
    lineHeight: 20,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  saveButton: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
  },
});