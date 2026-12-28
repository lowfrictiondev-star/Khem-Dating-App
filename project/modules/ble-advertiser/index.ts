import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

interface BleAdvertiserNativeModule {
  startAdvertising(serviceUuid: string, token: string): Promise<boolean>;
  stopAdvertising(): Promise<boolean>;
}

const BleAdvertiser: BleAdvertiserNativeModule | null =
  Platform.OS === 'android'
    ? requireNativeModule<BleAdvertiserNativeModule>('BleAdvertiser')
    : null;

export async function startBleAdvertising(
  serviceUuid: string,
  token: string
): Promise<boolean> {
  if (!BleAdvertiser) return false;
  return BleAdvertiser.startAdvertising(serviceUuid, token);
}

export async function stopBleAdvertising(): Promise<boolean> {
  if (!BleAdvertiser) return false;
  return BleAdvertiser.stopAdvertising();
}
