import { AppState, AppStateStatus } from 'react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { io, Socket } from 'socket.io-client';
import type { QueryClient } from '@tanstack/react-query';
import { tokenStorage } from '../storage/tokenStorage';
import { onTokenRefreshed, onUnauthorized, refreshAccessToken } from '../api/client';
import { queryClient as defaultQueryClient } from './queryClient';
import { store } from '../store';
import { clearAuth } from '../store/authSlice';
import {
  setAuctionSocketStatus,
  setNotifSocketStatus,
  setOffline,
} from '../store/uiSlice';

export const SOCKET_AUCTION_URL =
  process.env.EXPO_PUBLIC_SOCKET_AUCTION_URL || 'http://localhost:3003/auctions';

export const SOCKET_NOTIF_URL =
  process.env.EXPO_PUBLIC_SOCKET_NOTIF_URL || 'http://localhost:3006/notifications';

// 2 Singleton sockets matching contracts/socket.json
export const auctionSocket: Socket = io(SOCKET_AUCTION_URL, {
  transports: ['websocket'],
  path: '/socket.io',
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
});

export const notifSocket: Socket = io(SOCKET_NOTIF_URL, {
  transports: ['websocket'],
  path: '/socket.io',
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
});

/**
 * Connect sockets using current accessToken stored in SecureStore.
 * - /auctions allows both authenticated and guest read-only connections.
 * - /notifications strictly requires an accessToken (never connect as guest).
 */
export async function connectSockets(): Promise<void> {
  const token = (await tokenStorage.getAccessToken()) ?? undefined;
  const prevAuctionToken = (auctionSocket.auth as { token?: string } | undefined)?.token;
  const prevNotifToken = (notifSocket.auth as { token?: string } | undefined)?.token;

  if (token) {
    auctionSocket.auth = { token };
    notifSocket.auth = { token };
  } else {
    auctionSocket.auth = {};
    notifSocket.auth = {};
  }

  if (auctionSocket.connected) {
    if (prevAuctionToken !== token) {
      store.dispatch(setAuctionSocketStatus('connecting'));
      auctionSocket.disconnect().connect();
    }
  } else {
    store.dispatch(setAuctionSocketStatus('connecting'));
    auctionSocket.connect();
  }

  if (token) {
    if (notifSocket.connected) {
      if (prevNotifToken !== token) {
        store.dispatch(setNotifSocketStatus('connecting'));
        notifSocket.disconnect().connect();
      }
    } else {
      store.dispatch(setNotifSocketStatus('connecting'));
      notifSocket.connect();
    }
  } else if (notifSocket.connected) {
    notifSocket.disconnect();
    store.dispatch(setNotifSocketStatus('disconnected'));
  }
}

/**
 * Disconnect both sockets
 */
export function disconnectSockets(): void {
  auctionSocket.disconnect();
  notifSocket.disconnect();
  store.dispatch(setAuctionSocketStatus('disconnected'));
  store.dispatch(setNotifSocketStatus('disconnected'));
}

/**
 * Reconnect sockets with updated token and sync queries
 */
export async function reconnectSockets(qc?: QueryClient): Promise<void> {
  const targetClient = qc || defaultQueryClient;
  disconnectSockets();
  await connectSockets();
  targetClient.invalidateQueries();
}

/**
 * Sets up listeners for AppState (background -> active) and NetInfo (offline -> online),
 * syncs socket/offline states to Redux, and handles token refresh/logout synchronization.
 */
export function setupSocketAutoReconnect(qc: QueryClient = defaultQueryClient): () => void {
  let currentAppState: string = AppState.currentState || 'active';
  let wasOffline = false;
  let lastOfflineState: boolean | null = null;
  let isRecoveringAuth = false;

  const recoverSocketAuth = async (source: 'auction' | 'notif') => {
    if (isRecoveringAuth) {
      return;
    }
    isRecoveringAuth = true;

    try {
      const nextToken = await refreshAccessToken();
      if (!nextToken && source === 'auction') {
        auctionSocket.auth = {};
        store.dispatch(setAuctionSocketStatus('connecting'));
        if (!auctionSocket.connected) {
          auctionSocket.connect();
        }
      }
    } catch {
      // Single-flight refresh failed -> fallback /auctions to guest read-only, keep /notifications off
      notifSocket.auth = {};
      store.dispatch(setNotifSocketStatus('disconnected'));
      if (source === 'auction') {
        auctionSocket.auth = {};
        store.dispatch(setAuctionSocketStatus('connecting'));
        if (!auctionSocket.connected) {
          auctionSocket.connect();
        }
      }
    } finally {
      isRecoveringAuth = false;
    }
  };

  const handleAuctionConnect = () => store.dispatch(setAuctionSocketStatus('connected'));
  const handleAuctionDisconnect = (reason: Socket.DisconnectReason) => {
    store.dispatch(setAuctionSocketStatus('disconnected'));
    if (reason === 'io server disconnect') {
      void recoverSocketAuth('auction');
    }
  };
  const handleAuctionError = (err: Error) => {
    store.dispatch(setAuctionSocketStatus('disconnected'));
    if (String(err?.message ?? '').toUpperCase().includes('UNAUTHORIZED')) {
      void recoverSocketAuth('auction');
    }
  };

  const handleNotifConnect = () => store.dispatch(setNotifSocketStatus('connected'));
  const handleNotifDisconnect = (reason: Socket.DisconnectReason) => {
    store.dispatch(setNotifSocketStatus('disconnected'));
    if (reason === 'io server disconnect') {
      void recoverSocketAuth('notif');
    }
  };
  const handleNotifError = (err: Error) => {
    store.dispatch(setNotifSocketStatus('disconnected'));
    if (String(err?.message ?? '').toUpperCase().includes('UNAUTHORIZED')) {
      void recoverSocketAuth('notif');
    }
  };

  auctionSocket.on('connect', handleAuctionConnect);
  auctionSocket.on('disconnect', handleAuctionDisconnect);
  auctionSocket.on('connect_error', handleAuctionError);

  notifSocket.on('connect', handleNotifConnect);
  notifSocket.on('disconnect', handleNotifDisconnect);
  notifSocket.on('connect_error', handleNotifError);

  // 1. Listen for AppState changes
  const appStateSubscription = AppState.addEventListener('change', async (nextState: AppStateStatus) => {
    const isReturningToActive =
      (currentAppState === 'background' || currentAppState === 'inactive') &&
      nextState === 'active';

    currentAppState = nextState;

    if (isReturningToActive) {
      await reconnectSockets(qc);
    }
  });

  // 2. Listen for Network status changes
  const netInfoUnsubscribe = NetInfo.addEventListener(async (state: NetInfoState) => {
    const isOnline = Boolean(state.isConnected && state.isInternetReachable !== false);
    const isOffline = !isOnline;

    if (lastOfflineState !== isOffline) {
      lastOfflineState = isOffline;
      store.dispatch(setOffline(isOffline));
    }

    if (isOffline) {
      wasOffline = true;
    } else if (wasOffline) {
      wasOffline = false;
      await reconnectSockets(qc);
    }
  });

  // 3. Listen for token refresh event from Axios client
  const unsubscribeTokenRefreshed = onTokenRefreshed((newToken: string) => {
    auctionSocket.auth = { token: newToken };
    notifSocket.auth = { token: newToken };

    if (auctionSocket.connected) {
      store.dispatch(setAuctionSocketStatus('connecting'));
      auctionSocket.disconnect().connect();
    } else {
      store.dispatch(setAuctionSocketStatus('connecting'));
      auctionSocket.connect();
    }

    if (notifSocket.connected) {
      store.dispatch(setNotifSocketStatus('connecting'));
      notifSocket.disconnect().connect();
    } else {
      store.dispatch(setNotifSocketStatus('connecting'));
      notifSocket.connect();
    }
  });

  // 4. Listen for unauthorized / forced logout
  const unsubscribeUnauthorized = onUnauthorized(() => {
    store.dispatch(clearAuth());
    disconnectSockets();
    qc.clear();
  });

  return () => {
    auctionSocket.off('connect', handleAuctionConnect);
    auctionSocket.off('disconnect', handleAuctionDisconnect);
    auctionSocket.off('connect_error', handleAuctionError);

    notifSocket.off('connect', handleNotifConnect);
    notifSocket.off('disconnect', handleNotifDisconnect);
    notifSocket.off('connect_error', handleNotifError);

    appStateSubscription.remove();
    netInfoUnsubscribe();
    unsubscribeTokenRefreshed();
    unsubscribeUnauthorized();
  };
}
