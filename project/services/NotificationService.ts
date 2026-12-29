import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { NotificationSettings } from '@/types/User';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface PushNotification {
  id: string;
  title: string;
  body: string;
  data?: any;
  timestamp: Date;
  type: 'match' | 'message' | 'proximity' | 'general';
}

class NotificationService {
  private pushToken: string | null = null;
  private notificationSettings: NotificationSettings = {
    newMatches: true,
    newMessages: true,
    proximityAlerts: true,
    pushEnabled: true,
  };

  async initialize(): Promise<boolean> {
    try {
      // Request notification permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('Notification permission not granted');
        return false;
      }

      // Get push token for remote notifications
      if (Platform.OS !== 'web') {
        try {
          const projectId: string | undefined =
            Constants.expoConfig?.extra?.eas?.projectId ??
            Constants.easConfig?.projectId;

          if (!projectId) {
            console.warn('Expo EAS projectId is not configured; skipping push token fetch');
          } else {
            const token = await Notifications.getExpoPushTokenAsync({ projectId });
            this.pushToken = token.data;
            console.log('Push token:', this.pushToken);
          }
        } catch (error) {
          console.error('Failed to get push token:', error);
        }
      }

      return true;
    } catch (error) {
      console.error('Notification initialization failed:', error);
      return false;
    }
  }

  async sendLocalNotification(notification: Omit<PushNotification, 'id' | 'timestamp'>): Promise<void> {
    if (!this.notificationSettings.pushEnabled) {
      return;
    }

    // Check if this type of notification is enabled
    if (notification.type === 'match' && !this.notificationSettings.newMatches) {
      return;
    }
    if (notification.type === 'message' && !this.notificationSettings.newMessages) {
      return;
    }
    if (notification.type === 'proximity' && !this.notificationSettings.proximityAlerts) {
      return;
    }

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: notification.title,
          body: notification.body,
          data: notification.data,
          sound: 'default',
        },
        trigger: null, // Send immediately
      });
    } catch (error) {
      console.error('Failed to send local notification:', error);
    }
  }

  async sendMatchNotification(matchName: string, matchPhoto?: string): Promise<void> {
    await this.sendLocalNotification({
      title: '🎉 New Match!',
      body: `You and ${matchName} liked each other!`,
      type: 'match',
      data: {
        type: 'match',
        matchName,
        matchPhoto,
      },
    });
  }

  async sendMessageNotification(senderName: string, messagePreview: string): Promise<void> {
    await this.sendLocalNotification({
      title: `💬 ${senderName}`,
      body: messagePreview,
      type: 'message',
      data: {
        type: 'message',
        senderName,
      },
    });
  }

  async sendProximityNotification(count: number, venueName?: string): Promise<void> {
    const body = venueName
      ? `${count} potential matches nearby at ${venueName}`
      : `${count} potential matches in your area`;

    await this.sendLocalNotification({
      title: '⚡ Khem Smart Matches',
      body,
      type: 'proximity',
      data: {
        type: 'proximity',
        count,
        venueName,
      },
    });
  }

  updateNotificationSettings(settings: Partial<NotificationSettings>): void {
    this.notificationSettings = {
      ...this.notificationSettings,
      ...settings,
    };
  }

  getNotificationSettings(): NotificationSettings {
    return { ...this.notificationSettings };
  }

  getPushToken(): string | null {
    return this.pushToken;
  }

  async clearAllNotifications(): Promise<void> {
    try {
      await Notifications.dismissAllNotificationsAsync();
    } catch (error) {
      console.error('Failed to clear notifications:', error);
    }
  }

  async getBadgeCount(): Promise<number> {
    try {
      return await Notifications.getBadgeCountAsync();
    } catch (error) {
      console.error('Failed to get badge count:', error);
      return 0;
    }
  }

  async setBadgeCount(count: number): Promise<void> {
    try {
      await Notifications.setBadgeCountAsync(count);
    } catch (error) {
      console.error('Failed to set badge count:', error);
    }
  }
}

export const notificationService = new NotificationService();
