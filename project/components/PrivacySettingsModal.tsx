import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Switch,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, MapPin, Chrome as Home, Briefcase, Plus, Trash2, Shield } from 'lucide-react-native';
import { PrivacySettings } from '@/types/User';
import { privacyService } from '@/services/PrivacyService';
import * as Location from 'expo-location';
import { colors } from '@/theme/colors';

interface PrivacySettingsModalProps {
  visible: boolean;
  onClose: () => void;
  privacySettings: PrivacySettings;
  onSave: (settings: PrivacySettings) => void;
}

export function PrivacySettingsModal({
  visible,
  onClose,
  privacySettings,
  onSave,
}: PrivacySettingsModalProps) {
  const [settings, setSettings] = useState<PrivacySettings>(privacySettings);
  const [showAddZone, setShowAddZone] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneAddress, setNewZoneAddress] = useState('');
  const [newZoneRadius, setNewZoneRadius] = useState('150');
  const [newZoneType, setNewZoneType] = useState<'home' | 'work' | 'custom'>('home');

  useEffect(() => {
    setSettings(privacySettings);
  }, [privacySettings]);

  const handleSave = () => {
    onSave(settings);
    onClose();
  };

  const addPrivateZone = async () => {
    try {
      const radius = Number(newZoneRadius);
      if (!Number.isFinite(radius) || radius < 50 || radius > 1000) {
        Alert.alert('Invalid Radius', 'Choose a radius between 50 and 1,000 meters.');
        return;
      }

      const address = newZoneAddress.trim();
      const coordinates = address
        ? await Location.geocodeAsync(address)
        : [await Location.getCurrentPositionAsync({}).then(location => location.coords)];

      if (coordinates.length === 0) {
        Alert.alert('Address Not Found', 'Check the address and try again.');
        return;
      }

      const newZone = privacyService.createPrivateZone(
        newZoneName || `${newZoneType.charAt(0).toUpperCase() + newZoneType.slice(1)} Zone`,
        coordinates[0].latitude,
        coordinates[0].longitude,
        radius,
        newZoneType
      );

      setSettings(prev => ({
        ...prev,
        privateZones: [...prev.privateZones, newZone],
      }));

      setNewZoneName('');
      setNewZoneAddress('');
      setNewZoneRadius('150');
      setShowAddZone(false);
    } catch {
      Alert.alert('Error', 'Could not resolve this address or location. Check the address and location permissions.');
    }
  };

  const removePrivateZone = (zoneId: string) => {
    setSettings(prev => ({
      ...prev,
      privateZones: prev.privateZones.filter(zone => zone.id !== zoneId),
    }));
  };

  const getZoneIcon = (type: string) => {
    switch (type) {
      case 'home':
        return <Home size={16} color="#666" />;
      case 'work':
        return <Briefcase size={16} color="#666" />;
      default:
        return <MapPin size={16} color="#666" />;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Privacy Settings</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X size={24} color="#333" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Venue-Only Matching */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Shield size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>Venue-Only Matching</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Only show matches when you are at public venues like cafes, gyms, or parks
            </Text>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Enable venue-only matching</Text>
              <Switch
                value={settings.venueOnlyMatching}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, venueOnlyMatching: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
              />
            </View>
          </View>

          {/* Private Zones */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MapPin size={20} color={colors.accent} />
              <Text style={styles.sectionTitle}>Private Zones</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Encounters inside these areas are excluded from matching and encounter details.
            </Text>

            {settings.privateZones.map((zone) => (
              <View key={zone.id} style={styles.zoneItem}>
                <View style={styles.zoneInfo}>
                  {getZoneIcon(zone.type)}
                  <View style={styles.zoneDetails}>
                    <Text style={styles.zoneName}>{zone.name}</Text>
                    <Text style={styles.zoneRadius}>{zone.radius}m radius</Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => removePrivateZone(zone.id)}
                  style={styles.removeButton}>
                  <Trash2 size={16} color={colors.accent} />
                </TouchableOpacity>
              </View>
            ))}

            {!showAddZone ? (
              <TouchableOpacity
                style={styles.addZoneButton}
                onPress={() => setShowAddZone(true)}>
                <Plus size={20} color={colors.accent} />
                <Text style={styles.addZoneText}>Add Private Zone</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.addZoneForm}>
                <TextInput
                  style={styles.zoneNameInput}
                  placeholder="Private zone label (optional)"
                  value={newZoneName}
                  onChangeText={setNewZoneName}
                />
                <TextInput
                  style={styles.zoneNameInput}
                  placeholder="Address (or leave blank for current location)"
                  value={newZoneAddress}
                  onChangeText={setNewZoneAddress}
                  autoCapitalize="words"
                />
                <TextInput
                  style={styles.zoneNameInput}
                  placeholder="Radius in meters (50–1,000)"
                  value={newZoneRadius}
                  onChangeText={setNewZoneRadius}
                  keyboardType="number-pad"
                />
                
                <View style={styles.zoneTypeSelector}>
                  {(['home', 'work', 'custom'] as const).map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.zoneTypeButton,
                        newZoneType === type && styles.zoneTypeButtonActive,
                      ]}
                      onPress={() => setNewZoneType(type)}>
                      <Text
                        style={[
                          styles.zoneTypeText,
                          newZoneType === type && styles.zoneTypeTextActive,
                        ]}>
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.addZoneActions}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => {
                      setShowAddZone(false);
                      setNewZoneName('');
                      setNewZoneAddress('');
                    }}>
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={addPrivateZone}>
                    <Text style={styles.addButtonText}>Add Current Location</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* Instagram Privacy */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Instagram Integration</Text>
            </View>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Show Instagram photos</Text>
              <Switch
                value={settings.showInstagram}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, showInstagram: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
              />
            </View>
          </View>

          {/* Notifications */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Notifications</Text>
            </View>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Allow notifications</Text>
              <Switch
                value={settings.allowNotifications}
                onValueChange={(value) =>
                  setSettings(prev => ({ ...prev, allowNotifications: value }))
                }
                trackColor={{ false: '#ddd', true: colors.accent }}
                thumbColor="white"
              />
            </View>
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
  zoneItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  zoneInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  zoneDetails: {
    marginLeft: 12,
    flex: 1,
  },
  zoneName: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#333',
    marginBottom: 2,
  },
  zoneRadius: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#666',
  },
  removeButton: {
    padding: 8,
  },
  addZoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e9ecef',
    borderStyle: 'dashed',
  },
  addZoneText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: colors.accent,
    marginLeft: 8,
  },
  addZoneForm: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
  },
  zoneNameInput: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    marginBottom: 12,
  },
  zoneTypeSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  zoneTypeButton: {
    flex: 1,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  zoneTypeButtonActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  zoneTypeText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  zoneTypeTextActive: {
    color: 'white',
  },
  addZoneActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    color: '#666',
  },
  addButton: {
    flex: 2,
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: 'white',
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