import { AppState, AppStateStatus, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 30, // 30 seconds
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});

/**
 * Connects TanStack Query's focusManager and onlineManager to React Native's
 * AppState and NetInfo so refetchOnWindowFocus and refetchOnReconnect work on mobile.
 */
export function setupReactQueryManagers(): () => void {
  let appStateSubscription: { remove: () => void } | null = null;
  let netInfoUnsubscribe: (() => void) | null = null;

  focusManager.setEventListener((handleFocus) => {
    appStateSubscription?.remove();
    appStateSubscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (Platform.OS !== 'web') {
        handleFocus(status === 'active');
      }
    });

    return () => {
      appStateSubscription?.remove();
      appStateSubscription = null;
    };
  });

  onlineManager.setEventListener((setOnline) => {
    netInfoUnsubscribe?.();
    netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });

    return () => {
      netInfoUnsubscribe?.();
      netInfoUnsubscribe = null;
    };
  });

  return () => {
    appStateSubscription?.remove();
    appStateSubscription = null;
    netInfoUnsubscribe?.();
    netInfoUnsubscribe = null;
  };
}

export default queryClient;
