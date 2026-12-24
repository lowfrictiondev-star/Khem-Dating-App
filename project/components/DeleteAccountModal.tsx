import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, AlertTriangle, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '@/theme/colors';

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting: boolean;
}

const HOLD_DURATION = 2500;

export function DeleteAccountModal({
  visible,
  onClose,
  onDelete,
  isDeleting,
}: DeleteAccountModalProps) {
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const holdStartTime = useRef<number | null>(null);
  const holdInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      if (holdInterval.current) {
        clearInterval(holdInterval.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      resetHoldState();
    }
  }, [visible]);

  const resetHoldState = () => {
    setHoldProgress(0);
    setIsHolding(false);
    holdStartTime.current = null;
    if (holdInterval.current) {
      clearInterval(holdInterval.current);
      holdInterval.current = null;
    }
    progressAnim.setValue(0);
  };

  const handlePressIn = () => {
    if (isDeleting) return;

    setIsHolding(true);
    holdStartTime.current = Date.now();

    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    Animated.timing(progressAnim, {
      toValue: 1,
      duration: HOLD_DURATION,
      useNativeDriver: false,
    }).start();

    holdInterval.current = setInterval(() => {
      if (holdStartTime.current) {
        const elapsed = Date.now() - holdStartTime.current;
        const progress = Math.min(elapsed / HOLD_DURATION, 1);
        setHoldProgress(progress);

        if (progress >= 1) {
          if (holdInterval.current) {
            clearInterval(holdInterval.current);
            holdInterval.current = null;
          }

          if (Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          }

          onDelete();
        }
      }
    }, 50);
  };

  const handlePressOut = () => {
    if (holdProgress < 1) {
      resetHoldState();
    }
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.container}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              disabled={isDeleting}>
              <X size={24} color="#666" />
            </TouchableOpacity>

            <View style={styles.iconContainer}>
              <AlertTriangle size={48} color="#DC2626" />
            </View>

            <Text style={styles.title}>Delete Account</Text>

            <Text style={styles.warning}>
              Deleting your account will permanently remove your profile, photos,
              matches, and messages. This action cannot be undone.
            </Text>

            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={isDeleting}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              {isDeleting ? (
                <View style={styles.deletingButton}>
                  <ActivityIndicator size="small" color="white" />
                  <Text style={styles.deletingText}>Deleting...</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPressIn={handlePressIn}
                  onPressOut={handlePressOut}
                  activeOpacity={1}>
                  <Animated.View
                    style={[
                      styles.progressBar,
                      { width: progressWidth },
                    ]}
                  />
                  <View style={styles.deleteButtonContent}>
                    <Trash2 size={18} color="white" />
                    <Text style={styles.deleteButtonText}>
                      {isHolding ? 'Hold to Delete...' : 'Hold to Delete'}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {!isDeleting && (
              <Text style={styles.holdHint}>
                Press and hold the delete button for 2.5 seconds to confirm
              </Text>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  safeArea: {
    width: '100%',
    alignItems: 'center',
  },
  container: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 24,
    marginHorizontal: 20,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 4,
    zIndex: 1,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 8,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    color: '#333',
    marginBottom: 12,
  },
  warning: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#666',
  },
  deleteButton: {
    flex: 1.5,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#991B1B',
    borderRadius: 12,
  },
  deleteButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 1,
  },
  deleteButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  deletingButton: {
    flex: 1.5,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    opacity: 0.7,
  },
  deletingText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
  },
  holdHint: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#999',
    textAlign: 'center',
    marginTop: 16,
  },
});
