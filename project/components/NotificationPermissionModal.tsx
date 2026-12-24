import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Heart, MessageCircle, Zap, X } from 'lucide-react-native';
import { notificationService } from '@/services/NotificationService';

interface NotificationPermissionModalProps {
  visible: boolean;
  onClose: () => void;
  onPermissionGranted: () => void;
}

export function NotificationPermissionModal({
  visible,
  onClose,
  onPermissionGranted,
}: NotificationPermissionModalProps) {
  const [requesting, setRequesting] = useState(false);

  const handleRequestPermissions = async () => {
    setRequesting(true);
    
    try {
      const granted = await notificationService.initialize();
      
      if (granted) {
        onPermissionGranted();
        onClose();
      } else {
        // Show instructions for manual permission
        console.log('Permissions not granted');
      }
    } catch (error) {
      console.error('Permission request failed:', error);
    } finally {
      setRequesting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <LinearGradient
        colors={['#FF6B6B', '#FF8E53', '#FF6B9D']}
        style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={24} color="white" />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Bell size={64} color="white" />
            </View>

            <Text style={styles.title}>Stay Connected</Text>
            <Text style={styles.subtitle}>
              Get notified about new matches, messages, and when potential matches are nearby
            </Text>

            <View style={styles.featuresContainer}>
              <View style={styles.feature}>
                <Heart size={24} color="white" />
                <View style={styles.featureText}>
                  <Text style={styles.featureTitle}>New Matches</Text>
                  <Text style={styles.featureDescription}>
                    Know instantly when someone likes you back
                  </Text>
                </View>
              </View>

              <View style={styles.feature}>
                <MessageCircle size={24} color="white" />
                <View style={styles.featureText}>
                  <Text style={styles.featureTitle}>Messages</Text>
                  <Text style={styles.featureDescription}>
                    Never miss a message from your matches
                  </Text>
                </View>
              </View>

              <View style={styles.feature}>
                <Zap size={24} color="white" />
                <View style={styles.featureText}>
                  <Text style={styles.featureTitle}>Smart Matches</Text>
                  <Text style={styles.featureDescription}>
                    Get alerted when potential matches are nearby
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.allowButton, requesting && styles.buttonDisabled]}
              onPress={handleRequestPermissions}
              disabled={requesting}>
              <Text style={styles.allowButtonText}>
                {requesting ? 'Requesting...' : 'Allow Notifications'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.skipButton} onPress={onClose}>
              <Text style={styles.skipButtonText}>Maybe Later</Text>
            </TouchableOpacity>

            {Platform.OS === 'web' && (
              <Text style={styles.webNote}>
                Note: Push notifications work best on mobile devices
              </Text>
            )}
          </View>
        </SafeAreaView>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 32,
    fontFamily: 'Inter-Bold',
    color: 'white',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 18,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  featuresContainer: {
    width: '100%',
    marginBottom: 40,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  featureText: {
    flex: 1,
    marginLeft: 16,
  },
  featureTitle: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: 'white',
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 20,
  },
  allowButton: {
    backgroundColor: 'white',
    borderRadius: 25,
    paddingVertical: 16,
    paddingHorizontal: 40,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  allowButtonText: {
    fontSize: 18,
    fontFamily: 'Inter-Bold',
    color: '#FF4458',
  },
  skipButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  skipButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: 'rgba(255,255,255,0.8)',
  },
  webNote: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    marginTop: 20,
  },
});