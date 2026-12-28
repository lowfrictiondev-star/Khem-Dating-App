import { supabase } from '@/lib/supabase';
import { PermissionsAndroid, Platform } from 'react-native';
import {
  startBleAdvertising,
  stopBleAdvertising,
} from '../modules/ble-advertiser';

export interface BluetoothEncounter {
  deviceId: string;
  userId?: string;
  rssi: number;
  timestamp: Date;
  duration: number;
  distance: number;
  txPower?: number;
}

export interface BluetoothDevice {
  id: string;
  name?: string;
  rssi: number;
  serviceUUIDs?: string[];
  manufacturerData?: string;
  isConnectable: boolean;
}

class BluetoothService {
  private manager: any = null;
  private isScanning = false;
  private isAdvertising = false;
  private encounters: Map<string, BluetoothEncounter[]> = new Map();
  private activeDevices: Map<string, BluetoothDevice> = new Map();
  private scanStartTime: Date | null = null;
  private lastSyncedToken: Map<string, number> = new Map();

  private readonly KHEM_SERVICE_UUID = '6E400001-B5A3-F393-E0A9-E50E24DCCA9E';
  private readonly KHEM_CHARACTERISTIC_UUID = '6E400002-B5A3-F393-E0A9-E50E24DCCA9E';

  constructor() {
    // Only initialize BLE manager on native platforms
    if (Platform.OS !== 'web') {
      try {
        const { BleManager } = require('react-native-ble-plx');
        this.manager = new BleManager();
      } catch (error) {
        console.warn('BLE not available:', error);
      }
    }
  }

  private async requestAndroidPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true;
    }

    const apiLevel =
      typeof Platform.Version === 'number'
        ? Platform.Version
        : parseInt(Platform.Version, 10);

    // Android 12+ (API 31+) requires runtime BLUETOOTH_* permissions
    if (apiLevel >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
      ]);

      return (
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE] ===
          PermissionsAndroid.RESULTS.GRANTED
      );
    }

    // Android 11 and below require fine location for BLE scanning
    const locationResult = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
    );

    return locationResult === PermissionsAndroid.RESULTS.GRANTED;
  }

  async initialize(): Promise<boolean> {
    if (Platform.OS === 'web') {
      console.log('Bluetooth not available on web platform');
      return false;
    }

    if (!this.manager) {
      console.warn('BLE manager not available');
      return false;
    }

    try {
      const hasPermissions = await this.requestAndroidPermissions();
      if (!hasPermissions) {
        console.warn('Required Android Bluetooth permissions were not granted');
        return false;
      }

      const state = await this.manager.state();

      if (state !== 'PoweredOn') {
        console.log('Bluetooth is not powered on:', state);
        return false;
      }

      this.manager.onStateChange((state: string) => {
        if (state === 'PoweredOn') {
          console.log('Bluetooth powered on');
        } else {
          console.log('Bluetooth state changed:', state);
          this.stopScanning();
        }
      });

      return true;
    } catch (error) {
      console.error('Failed to initialize Bluetooth:', error);
      return false;
    }
  }

  async startScanning(userId: string): Promise<void> {
    if (Platform.OS === 'web' || this.isScanning || !this.manager) {
      return;
    }

    try {
      this.isScanning = true;
      this.scanStartTime = new Date();

      console.log('Starting Bluetooth scan for Khem users...');

      this.manager.startDeviceScan(
        [this.KHEM_SERVICE_UUID],
        { allowDuplicates: true },
        (error: any, device: any) => {
          if (error) {
            console.error('Scan error:', error);
            return;
          }

          if (device) {
            this.handleDeviceDiscovered(device);
          }
        }
      );

      setTimeout(() => {
        if (this.isScanning) {
          this.stopScanning();
        }
      }, 30000);
    } catch (error) {
      console.error('Failed to start scanning:', error);
      this.isScanning = false;
    }
  }

    private estimateDistance(rssi: number, txPower = -59): number {
    if (rssi === 0) return -1;
    const ratio = (txPower - rssi) / 20;
    return Math.pow(10, ratio);
  }

    private extractTokenFromDevice(device: any): string | null {
    // 1. Check manufacturerData (base64: 2-byte manufacturer ID + 16-char user token)
    if (device.manufacturerData) {
      try {
        const decoded = atob(device.manufacturerData);
        const payload = decoded.slice(2).trim();
        if (/^[0-9a-f]{8,16}$/i.test(payload)) {
          return payload;
        }
      } catch {
        // ignore malformed base64
      }
    }

    // 2. Fallback to serviceData
    if (device.serviceData) {
      const uuidKey = Object.keys(device.serviceData).find(
        (k) => k.toLowerCase() === this.KHEM_SERVICE_UUID.toLowerCase()
      );
      if (uuidKey && device.serviceData[uuidKey]) {
        try {
          const decoded = atob(device.serviceData[uuidKey]).trim();
          if (decoded.length >= 8) return decoded;
        } catch {
          // ignore malformed base64
        }
      }
    }

    // 3. Fallback to localName / name
    const name = (device.localName || device.name || '').trim();
    if (/^[0-9a-f]{8,16}$/i.test(name)) {
      return name;
    }

    return null;
  }


  private handleDeviceDiscovered(device: any): void {
    console.log('📡 BLE seen:', {
      id: device.id,
      name: device.name,
      localName: device.localName,
      rssi: device.rssi,
      serviceUUIDs: device.serviceUUIDs,
      serviceData: device.serviceData,
      manufacturerData: device.manufacturerData,
    });
    if (!device.rssi || !device.id) return;

    const bluetoothDevice: BluetoothDevice = {
      id: device.id,
      name: device.name || undefined,
      rssi: device.rssi,
      serviceUUIDs: device.serviceUUIDs || undefined,
      manufacturerData: device.manufacturerData || undefined,
      isConnectable: device.isConnectable || false,
    };

    this.activeDevices.set(device.id, bluetoothDevice);

    const token = this.extractTokenFromDevice(device);
    if (!token) return;

    // Throttle to once every 60 seconds per detected device
    const now = Date.now();
    const lastSynced = this.lastSyncedToken.get(token) || 0;
    if (now - lastSynced < 60000) return;

    this.lastSyncedToken.set(token, now);
    const distance = this.estimateDistance(device.rssi);
    this.syncBleEncounterToSupabase(token, device.rssi, distance);
  }


  async startAdvertising(userId: string): Promise<void> {
    if (Platform.OS !== 'android' || this.isAdvertising) {
      return;
    }

    try {
      // Keep the broadcasted token <= 16 chars to fit cleanly in the scan response
      const token = userId.replace(/-/g, '').slice(0, 16);
      await startBleAdvertising(this.KHEM_SERVICE_UUID, token);
      this.isAdvertising = true;
      console.log('Started BLE advertising');
    } catch (error) {
      this.isAdvertising = false;
      console.error('Failed to start BLE advertising:', error);
    }
  }

  stopScanning(): void {
    if (this.isScanning && this.manager) {
      this.manager.stopDeviceScan();
      this.isScanning = false;
      this.scanStartTime = null;
      console.log('Stopped Bluetooth scanning');
    }
  }

  stopAdvertising(): void {
    if (this.isAdvertising) {
      stopBleAdvertising().catch((error) =>
        console.warn('Error stopping BLE advertising:', error)
      );
      this.isAdvertising = false;
      console.log('Stopped Bluetooth advertising');
    }
  }

  getEncountersForUser(userId: string): BluetoothEncounter[] {
    return this.encounters.get(userId) || [];
  }

  getAllEncounters(): Map<string, BluetoothEncounter[]> {
    return new Map(this.encounters);
  }

  getActiveDevices(): BluetoothDevice[] {
    return Array.from(this.activeDevices.values());
  }

  isCurrentlyScanning(): boolean {
    return this.isScanning;
  }

  isCurrentlyAdvertising(): boolean {
    return this.isAdvertising;
  }

  // <-- Replace the old syncBleEncounterToSupabase with the new one here:
  private async syncBleEncounterToSupabase(
    otherToken: string,
    rssi: number,
    distance: number
  ): Promise<void> {
    if (!supabase) return;
    try {
      const { data, error } = await supabase.rpc('record_ble_proximity', {
        p_other_token: otherToken,
        p_rssi: Math.round(rssi),
        p_distance: Number(distance.toFixed(2)),
      });
      if (error) {
        console.error('BLE Supabase sync failed:', error.message);
      } else if (data) {
        console.log('Recorded new BLE encounter with token:', otherToken);
      }
    } catch (err) {
      console.error('BLE Supabase sync error:', err);
    }
  }

    calculateBluetoothProximityScore(encounters: BluetoothEncounter[]): {
    averageRSSI: number;
    averageDistance: number;
    totalDuration: number;
    encounterCount: number;
    proximityScore: number;
  } {
    if (encounters.length === 0) {
      return {
        averageRSSI: 0,
        averageDistance: 0,
        totalDuration: 0,
        encounterCount: 0,
        proximityScore: 0,
      };
    }

    const averageRSSI =
      encounters.reduce((sum, e) => sum + e.rssi, 0) / encounters.length;
    const averageDistance =
      encounters.reduce((sum, e) => sum + e.distance, 0) / encounters.length;
    const totalDuration = encounters.reduce((sum, e) => sum + e.duration, 0);
    const encounterCount = encounters.length;

    let proximityScore = 0;

    if (averageRSSI > -50) proximityScore += 40;
    else if (averageRSSI > -70) proximityScore += 30;
    else if (averageRSSI > -85) proximityScore += 20;
    else proximityScore += 10;

    if (encounterCount >= 10) proximityScore += 30;
    else if (encounterCount >= 5) proximityScore += 20;
    else if (encounterCount >= 2) proximityScore += 10;

    if (totalDuration >= 300) proximityScore += 30;
    else if (totalDuration >= 120) proximityScore += 20;
    else if (totalDuration >= 60) proximityScore += 10;

    return {
      averageRSSI,
      averageDistance,
      totalDuration,
      encounterCount,
      proximityScore: Math.min(proximityScore, 100),
    };
  }

  destroy(): void {
    this.stopScanning();
    this.stopAdvertising();
    this.encounters.clear();
    this.activeDevices.clear();

    if (this.manager && Platform.OS !== 'web') {
      try {
        this.manager.destroy();
      } catch (error) {
        console.warn('Error destroying BLE manager:', error);
      }
    }
  }
}

export const bluetoothService = new BluetoothService();
  
