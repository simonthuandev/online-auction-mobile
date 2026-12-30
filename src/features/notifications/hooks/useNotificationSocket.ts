import { useCallback, useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import type { Notification, NotificationPage } from '../../../api/notification.api';
import { showToast } from '../../../components';
import { notifSocket } from '../../../lib/socket';
import { navigateFromRoot } from '../../../navigation/navigationRef';
import { store, useAppDispatch } from '../../../store';
import { setUnreadNotificationCount } from '../../../store/uiSlice';
import {
  notificationKeys,
  useMarkNotificationReadMutation,
  useNotificationAuthState,
  useUnreadNotificationCountQuery,
} from './useNotifications';
import { resolveNotificationTarget } from '../utils/notificationHelper';
import {
  hydrateNotificationMuteState,
  isNotificationToastMuted,
} from '../utils/notificationMute';
import { orderKeys } from '../../orders/hooks/useOrders';
import { auctionKeys } from '../../auctions/hooks/useAuctions';
import { paymentMethodKeys } from '../../payments/hooks/usePaymentMethods';
import {
  refreshSessionRole,
  sellerApplicationKeys,
} from '../../auth/hooks/useSellerApplication';

const MAX_SEEN_IDS = 200;

function prependToNotificationCache(
  existing: InfiniteData<NotificationPage, number> | undefined,
  incoming: Notification
): InfiniteData<NotificationPage, number> | undefined {
  if (!existing || !existing.pages?.length) {
    return existing;
  }

  const alreadyExists = existing.pages.some((page) =>
    (page.items ?? []).some((item) => item.id === incoming.id)
  );
  if (alreadyExists) {
    return existing;
  }

  return {
    ...existing,
    pages: existing.pages.map((page, index) => {
      if (index === 0) {
        return {
          ...page,
          items: [incoming, ...(page.items ?? [])],
          total: (page.total ?? 0) + 1,
        };
      }
      return {
        ...page,
        total: (page.total ?? 0) + 1,
      };
    }),
  };
}

function triggerNotificationHaptic(type: Notification['type'] | undefined): void {
  if (AppState.currentState !== 'active') {
    return;
  }

  if (type === 'OUTBID') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  } else if (type === 'AUCTION_WON' || type === 'PAYMENT_SUCCESS') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } else {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

/**
 * Global hook for /notifications realtime socket events:
 * - Syncs unread count into Redux for Bottom Tab badge
 * - Listens for `notification:new` -> prepends cache, increments badge, triggers Haptics & In-App Banner
 * - Refetches GET /api/notifications when app returns from background to active
 */
export function useNotificationSocket(): void {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const { canFetch, refreshTokenPresence } = useNotificationAuthState();
  const seenIdsRef = useRef<Set<string>>(new Set());

  useUnreadNotificationCountQuery(canFetch);
  const { mutate: markAsRead } = useMarkNotificationReadMutation();

  const handleBannerPress = useCallback(
    (notification: Notification) => {
      if (!notification.isRead && notification.id) {
        markAsRead({
          id: notification.id,
          wasUnread: true,
          notification,
        });
      }

      const target = resolveNotificationTarget(notification);
      if (target?.screen === 'AuctionRoom') {
        navigateFromRoot('AuctionRoom', target.params);
      } else if (target?.screen === 'OrderDetail') {
        navigateFromRoot('OrderDetail', target.params);
      } else if (target?.screen === 'SellerApplication') {
        navigateFromRoot('SellerApplication');
      } else {
        navigateFromRoot('MainTabs', { screen: 'Notifications' });
      }
    },
    [markAsRead]
  );

  useEffect(() => {
    void hydrateNotificationMuteState();
  }, []);

  useEffect(() => {
    const handleNewNotification = (payload: Notification) => {
      if (!payload || typeof payload !== 'object' || !payload.id) {
        return;
      }

      if (seenIdsRef.current.has(payload.id)) {
        return;
      }
      seenIdsRef.current.add(payload.id);
      if (seenIdsRef.current.size > MAX_SEEN_IDS) {
        const oldest = seenIdsRef.current.values().next().value;
        if (oldest) {
          seenIdsRef.current.delete(oldest);
        }
      }

      const cachedAll = queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
        notificationKeys.list('ALL')
      );
      const alreadyInCache = Boolean(
        cachedAll?.pages.some((p) => (p.items ?? []).some((item) => item.id === payload.id))
      );

      if (cachedAll) {
        queryClient.setQueryData(
          notificationKeys.list('ALL'),
          prependToNotificationCache(cachedAll, payload)
        );
      } else {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.list('ALL') });
      }

      if (!payload.isRead) {
        const cachedUnread = queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
          notificationKeys.list('UNREAD')
        );
        if (cachedUnread) {
          queryClient.setQueryData(
            notificationKeys.list('UNREAD'),
            prependToNotificationCache(cachedUnread, payload)
          );
        } else {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.list('UNREAD') });
        }

        if (!alreadyInCache) {
          const cachedCount = queryClient.getQueryData<number>(notificationKeys.unreadCount());
          const currentReduxCount = store.getState().ui.unreadNotificationCount;
          const nextCount = (cachedCount ?? currentReduxCount) + 1;
          queryClient.setQueryData<number>(notificationKeys.unreadCount(), nextCount);
          dispatch(setUnreadNotificationCount(nextCount));
        }
      }

      const isMuted = isNotificationToastMuted();

      if (!isMuted) {
        triggerNotificationHaptic(payload.type);
      }

      if (
        payload.type === 'PAYMENT_SUCCESS' ||
        payload.type === 'AUCTION_WON' ||
        payload.type === 'ORDER_COMPLETED' ||
        payload.type === 'DEPOSIT_FORFEITED'
      ) {
        void queryClient.invalidateQueries({ queryKey: orderKeys.all });
        const rawOrderId =
          payload.metadata && typeof payload.metadata === 'object'
            ? (payload.metadata as Record<string, unknown>).orderId
            : undefined;
        const orderId = typeof rawOrderId === 'string' ? rawOrderId.trim() : '';
        if (orderId) {
          void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
          void queryClient.invalidateQueries({ queryKey: orderKeys.payment(orderId) });
        }
      }

      if (
        payload.type === 'AUCTION_WON' ||
        payload.type === 'AUCTION_ENDED'
      ) {
        void queryClient.invalidateQueries({ queryKey: paymentMethodKeys.depositsRoot() });
        void queryClient.invalidateQueries({ queryKey: auctionKeys.all });
      }

      if (
        payload.type === 'DEPOSIT_HELD' ||
        payload.type === 'DEPOSIT_REFUNDED' ||
        payload.type === 'DEPOSIT_FORFEITED'
      ) {
        void queryClient.invalidateQueries({ queryKey: paymentMethodKeys.depositsRoot() });
        const rawAuctionId =
          payload.metadata && typeof payload.metadata === 'object'
            ? (payload.metadata as Record<string, unknown>).auctionId
            : undefined;
        const auctionId = typeof rawAuctionId === 'string' ? rawAuctionId.trim() : '';
        if (auctionId) {
          void queryClient.invalidateQueries({
            queryKey: auctionKeys.depositStatus(auctionId),
          });
        }
      }

      if (payload.type === 'SELLER_APPLICATION_UPDATE') {
        void queryClient.invalidateQueries({ queryKey: sellerApplicationKeys.all });
        const rawStatus =
          payload.metadata && typeof payload.metadata === 'object'
            ? (payload.metadata as Record<string, unknown>).status
            : undefined;
        if (rawStatus === 'APPROVED') {
          void refreshSessionRole(queryClient, dispatch).catch((err) => {
            console.warn('[useNotificationSocket] Role refresh warning:', err);
          });
        }
      }

      if (AppState.currentState === 'active' && !isMuted) {
        showToast({
          type: 'notification',
          title: payload.title ?? 'Thông báo mới',
          message: payload.message ?? 'Bạn có cập nhật mới từ AuctionHub.',
          visibilityTime: 4500,
          onPress: () => handleBannerPress(payload),
        });
      }
    };

    const handleSocketConnect = () => {
      if (canFetch) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      }
    };

    notifSocket.on('notification:new', handleNewNotification);
    notifSocket.on('connect', handleSocketConnect);

    return () => {
      notifSocket.off('notification:new', handleNewNotification);
      notifSocket.off('connect', handleSocketConnect);
    };
  }, [canFetch, dispatch, handleBannerPress, queryClient]);

  // Refetch notifications when returning from background to foreground
  useEffect(() => {
    let currentAppState: string = AppState.currentState || 'active';

    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const returningToForeground =
        (currentAppState === 'background' || currentAppState === 'inactive') &&
        nextState === 'active';

      currentAppState = nextState;

      if (returningToForeground) {
        void refreshTokenPresence().then((hasAuth) => {
          if (hasAuth) {
            void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          }
        });
      }
    });

    return () => subscription.remove();
  }, [queryClient, refreshTokenPresence]);
}
