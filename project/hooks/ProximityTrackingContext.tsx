import { createContext, useContext } from 'react';
import type { Dispatch, SetStateAction } from 'react';

export type ProximityTrackingStatus =
  | 'idle'
  | 'initializing'
  | 'active'
  | 'permission-denied'
  | 'error';

interface ProximityTrackingContextValue {
  status: ProximityTrackingStatus;
  setStatus: Dispatch<SetStateAction<ProximityTrackingStatus>>;
  isTracking: boolean;
  setIsTracking: Dispatch<SetStateAction<boolean>>;
}

export const ProximityTrackingContext =
  createContext<ProximityTrackingContextValue | null>(null);

export function useProximityTrackingContext(): ProximityTrackingContextValue {
  const context = useContext(ProximityTrackingContext);
  if (!context) {
    throw new Error(
      'useProximityTrackingContext must be used within ProximityTrackingContext.Provider'
    );
  }
  return context;
}
