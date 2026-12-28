import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { InfiniteData, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import type { Auction, AuctionStatus, Bid, BidPage } from '../../../api/auction.api';
import { showToast } from '../../../components';
import { formatVnd } from '../../../lib/money';
import { auctionSocket, connectSockets } from '../../../lib/socket';
import { useAppDispatch, useAppSelector } from '../../../store';
import { setActiveAuctionId } from '../../../store/uiSlice';
import { auctionKeys } from './useAuctions';

export interface AuctionSubscribeAck {
  ok: boolean;
  auctionId?: string;
  code?: string;
}

export interface AuctionBidUpdatedPayload {
  auctionId: string;
  bidId?: string;
  currentPrice: string;
  amount?: string;
  newBidderId: string;
  previousBidderId?: string | null;
  bidTime?: string;
  createdAt?: string;
  version: number;
  /** Soft-Close (v0.3): new endTime after a bid in the closing window. */
  endTime?: string;
  extended?: boolean;
  extensionCount?: number;
}

export interface AuctionStatusChangedPayload {
  auctionId: string;
  status: Extract<AuctionStatus, 'ACTIVE' | 'ENDED'>;
  version: number;
  winnerId?: string | null;
  finalPrice?: string | null;
}

export interface UseAuctionSocketOptions {
  auctionId: string | undefined;
  currentVersion: number;
  currentLeaderId?: string | null;
  onPriceUpdated?: () => void;
}

export interface UseAuctionSocketResult {
  isSubscribed: boolean;
  realtimeLeader: { bidderId: string; version: number } | null;
}

/**
 * Manages /auctions Socket.IO room subscription for an AuctionRoomScreen:
 * - Emits `auction:subscribe` with ack on focus and `auction:unsubscribe` on blur/unmount
 * - Enforces `incoming.version > current.version` to ignore out-of-order packets
 * - Triggers Warning haptic feedback + toast when the current user is OUTBID in-room
 * - Rejoins room and refetches detail + bids on socket reconnect and AppState background -> active
 */
export function useAuctionSocket({
  auctionId,
  currentVersion,
  currentLeaderId,
  onPriceUpdated,
}: UseAuctionSocketOptions): UseAuctionSocketResult {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);

  const [isSubscribed, setIsSubscribed] = useState(false);
  const [realtimeLeader, setRealtimeLeader] = useState<{
    bidderId: string;
    version: number;
  } | null>(null);

  const latestVersionRef = useRef<number>(currentVersion);
  const currentLeaderRef = useRef<string | null>(currentLeaderId ?? null);
  const onPriceUpdatedRef = useRef(onPriceUpdated);

  useEffect(() => {
    if (currentVersion > latestVersionRef.current) {
      latestVersionRef.current = currentVersion;
    }
  }, [currentVersion]);

  useEffect(() => {
    currentLeaderRef.current = currentLeaderId ?? null;
  }, [currentLeaderId]);

  useEffect(() => {
    onPriceUpdatedRef.current = onPriceUpdated;
  }, [onPriceUpdated]);

  const subscribeToRoom = useCallback(
    (targetAuctionId: string) => {
      if (!auctionSocket.connected) {
        if (!auctionSocket.active) {
          void connectSockets().catch((err) => {
            console.warn('[useAuctionSocket] Connect error:', err);
          });
        }
        return;
      }

      auctionSocket
        .timeout(5000)
        .emit(
          'auction:subscribe',
          { auctionId: targetAuctionId },
          (err: Error | null, ack?: AuctionSubscribeAck) => {
            if (err) {
              setIsSubscribed(false);
              console.warn('[useAuctionSocket] Subscribe ack timed out:', err.message);
              return;
            }
            if (ack?.ok) {
              setIsSubscribed(true);
            } else {
              setIsSubscribed(false);
              if (ack?.code) {
                console.warn('[useAuctionSocket] Subscribe rejected:', ack.code);
              }
            }
          }
        );
    },
    []
  );

  const syncAuctionFromRest = useCallback(
    (targetAuctionId: string) => {
      void queryClient.invalidateQueries({ queryKey: auctionKeys.detail(targetAuctionId) });
      void queryClient.invalidateQueries({ queryKey: auctionKeys.bids(targetAuctionId) });
    },
    [queryClient]
  );

  useFocusEffect(
    useCallback(() => {
      if (!auctionId?.trim()) {
        return undefined;
      }

      const targetId = auctionId.trim();
      dispatch(setActiveAuctionId(targetId));

      const cachedAuction = queryClient.getQueryData<Auction>(auctionKeys.detail(targetId));
      if (typeof cachedAuction?.version === 'number') {
        latestVersionRef.current = Math.max(latestVersionRef.current, cachedAuction.version);
      }

      subscribeToRoom(targetId);

      const handleConnect = () => {
        subscribeToRoom(targetId);
        syncAuctionFromRest(targetId);
      };

      const handleDisconnect = () => {
        setIsSubscribed(false);
      };

      const handleBidUpdated = (payload: AuctionBidUpdatedPayload) => {
        if (!payload || payload.auctionId !== targetId) {
          return;
        }
        if (typeof payload.version !== 'number') {
          return;
        }

        const cached = queryClient.getQueryData<Auction>(auctionKeys.detail(targetId));
        const knownVersion = Math.max(latestVersionRef.current, cached?.version ?? 0);

        // Strict version guard: ignore out-of-order / stale packets
        if (payload.version <= knownVersion) {
          return;
        }

        const prevLeaderBeforeEvent = currentLeaderRef.current;
        latestVersionRef.current = payload.version;

        const nextPrice = payload.currentPrice ?? payload.amount ?? cached?.currentPrice ?? '0';
        const nextBidderId = payload.newBidderId;

        if (nextBidderId) {
          currentLeaderRef.current = nextBidderId;
          setRealtimeLeader({ bidderId: nextBidderId, version: payload.version });
        }

        // Update Auction detail cache immediately (incl. Soft-Close endTime/extensionCount)
        const nextEndTime =
          typeof payload.endTime === 'string' && payload.endTime.trim()
            ? payload.endTime
            : undefined;
        const nextExtensionCount =
          typeof payload.extensionCount === 'number' ? payload.extensionCount : undefined;

        queryClient.setQueryData<Auction>(auctionKeys.detail(targetId), (existing) => {
          if (!existing) return existing;
          return {
            ...existing,
            currentPrice: nextPrice,
            leadingBidderId: nextBidderId ?? existing.leadingBidderId,
            version: payload.version,
            ...(nextEndTime ? { endTime: nextEndTime } : {}),
            ...(nextExtensionCount !== undefined ? { extensionCount: nextExtensionCount } : {}),
          };
        });

        if (payload.extended === true && AppState.currentState === 'active') {
          const maxExtensions = cached?.maxExtensions;
          const countLabel =
            nextExtensionCount !== undefined
              ? typeof maxExtensions === 'number' && maxExtensions > 0
                ? ` (lần ${nextExtensionCount}/${maxExtensions})`
                : ` (lần ${nextExtensionCount})`
              : '';
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          showToast({
            type: 'info',
            title: 'Phiên vừa được gia hạn tự động',
            message: `Chống bắn tỉa: thời gian kết thúc đã được lùi lại${countLabel}.`,
          });
        }

        // Prepend realtime bid into bids cache if we have bidder + amount, then sync with REST
        const bidTimestamp = payload.bidTime ?? payload.createdAt ?? new Date().toISOString();
        const bidId = payload.bidId ?? `rt-${targetId}-${payload.version}`;
        if (nextBidderId && nextPrice) {
          const realtimeBid: Bid = {
            id: bidId,
            auctionId: targetId,
            bidderId: nextBidderId,
            amount: nextPrice,
            createdAt: bidTimestamp,
          };

          queryClient.setQueryData<InfiniteData<BidPage, number>>(
            auctionKeys.bids(targetId),
            (existing) => {
              if (!existing || !existing.pages?.length) return existing;
              const duplicate = existing.pages.some((p) =>
                (p.items ?? []).some(
                  (b) =>
                    b.id === realtimeBid.id ||
                    (b.bidderId === realtimeBid.bidderId && b.amount === realtimeBid.amount)
                )
              );
              if (duplicate) return existing;
              return {
                ...existing,
                pages: existing.pages.map((page, index) =>
                  index === 0
                    ? {
                        ...page,
                        items: [realtimeBid, ...(page.items ?? [])],
                        total: (page.total ?? 0) + 1,
                      }
                    : { ...page, total: (page.total ?? 0) + 1 }
                ),
              };
            }
          );
        }

        onPriceUpdatedRef.current?.();

        // Trigger Warning Haptics if current user was just outbid while viewing the room
        const wasOutbid =
          Boolean(currentUserId) &&
          nextBidderId !== currentUserId &&
          (payload.previousBidderId === currentUserId ||
            prevLeaderBeforeEvent === currentUserId);

        if (wasOutbid && AppState.currentState === 'active') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          showToast({
            type: 'warning',
            title: 'Bạn vừa bị vượt giá!',
            message: `Giá hiện tại đã tăng lên ${formatVnd(nextPrice)}.`,
          });
        }

        void queryClient.invalidateQueries({ queryKey: auctionKeys.bids(targetId) });
        void queryClient.invalidateQueries({ queryKey: auctionKeys.lists() });
      };

      const handleStatusChanged = (payload: AuctionStatusChangedPayload) => {
        if (!payload || payload.auctionId !== targetId) {
          return;
        }
        if (typeof payload.version !== 'number') {
          return;
        }

        const cached = queryClient.getQueryData<Auction>(auctionKeys.detail(targetId));
        const knownVersion = Math.max(latestVersionRef.current, cached?.version ?? 0);

        if (payload.version <= knownVersion) {
          return;
        }

        latestVersionRef.current = payload.version;

        queryClient.setQueryData<Auction>(auctionKeys.detail(targetId), (existing) => {
          if (!existing) return existing;
          return {
            ...existing,
            status: payload.status,
            version: payload.version,
            winnerId:
              payload.winnerId !== undefined ? payload.winnerId : existing.winnerId,
            finalPrice:
              payload.finalPrice !== undefined ? payload.finalPrice : existing.finalPrice,
          };
        });

        if (AppState.currentState === 'active') {
          if (payload.status === 'ACTIVE') {
            showToast({
              type: 'info',
              title: 'Phiên đấu giá đã bắt đầu',
              message: 'Bạn có thể đặt giá ngay bây giờ.',
            });
          } else if (payload.status === 'ENDED') {
            showToast({
              type: 'info',
              title: 'Phiên đấu giá đã kết thúc',
              message: payload.finalPrice
                ? `Giá chốt cuối cùng: ${formatVnd(payload.finalPrice)}.`
                : 'Hệ thống đang cập nhật kết quả cuối cùng.',
            });
          }
        }

        syncAuctionFromRest(targetId);
        void queryClient.invalidateQueries({ queryKey: auctionKeys.lists() });
      };

      // Lifecycle OS: rejoin room & refetch detail + bids when returning from background
      let currentAppState: string = AppState.currentState || 'active';
      const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
        const returningToForeground =
          (currentAppState === 'background' || currentAppState === 'inactive') &&
          nextState === 'active';

        currentAppState = nextState;

        if (returningToForeground) {
          subscribeToRoom(targetId);
          syncAuctionFromRest(targetId);
        }
      });

      auctionSocket.on('connect', handleConnect);
      auctionSocket.on('disconnect', handleDisconnect);
      auctionSocket.on('auction:bid_updated', handleBidUpdated);
      auctionSocket.on('auction:status_changed', handleStatusChanged);

      return () => {
        appStateSub.remove();
        auctionSocket.off('connect', handleConnect);
        auctionSocket.off('disconnect', handleDisconnect);
        auctionSocket.off('auction:bid_updated', handleBidUpdated);
        auctionSocket.off('auction:status_changed', handleStatusChanged);

        if (auctionSocket.connected) {
          auctionSocket.emit('auction:unsubscribe', { auctionId: targetId });
        }
        setIsSubscribed(false);
        dispatch(setActiveAuctionId(null));
      };
    }, [auctionId, currentUserId, dispatch, queryClient, subscribeToRoom, syncAuctionFromRest])
  );

  return {
    isSubscribed,
    realtimeLeader,
  };
}

