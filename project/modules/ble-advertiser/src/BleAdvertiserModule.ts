import { NativeModule, requireNativeModule } from 'expo';

import { BleAdvertiserModuleEvents } from './BleAdvertiser.types';

declare class BleAdvertiserModule extends NativeModule<BleAdvertiserModuleEvents> {
  PI: number;
  hello(): string;
  setValueAsync(value: string): Promise<void>;
}

// This call loads the native module object from the JSI.
export default requireNativeModule<BleAdvertiserModule>('BleAdvertiser');
