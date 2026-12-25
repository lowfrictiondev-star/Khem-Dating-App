import { Platform } from 'react-native';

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

  private handleDeviceDiscovered(device: any): void {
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
  }

  async startAdvertising(_userId: string): Promise<void> {
    throw new Error('BLE advertising is not supported by the configured react-native-ble-plx implementation');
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

    const averageRSSI = encounters.reduce((sum, e) => sum + e.rssi, 0) / encounters.length;
    const averageDistance = encounters.reduce((sum, e) => sum + e.distance, 0) / encounters.length;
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