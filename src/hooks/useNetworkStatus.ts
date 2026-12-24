import { useEffect, useState } from 'react';
import NetInfo, { NetInfoState, NetInfoStateType } from '@react-native-community/netinfo';

// NetInfo's own check asks a Google server every minute. It reveals the user's address to a service
// the app does not need, and reports "offline" on every network that blocks that server.
NetInfo.configure({ reachabilityShouldRun: () => false });

/** False only when the device has no network at all. A failed download reports its own error. */
export function useNetworkStatus(): boolean {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const update = (state: NetInfoState) => setIsOnline(state.type !== NetInfoStateType.none);
    return NetInfo.addEventListener(update);
  }, []);

  return isOnline;
}
