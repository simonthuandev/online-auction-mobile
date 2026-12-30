import type { Notification, NotificationType } from '../../../api/notification.api';
import { formatLocalTime } from '../../../lib/time';

export type NotificationNavigationTarget =
  | { screen: 'AuctionRoom'; params: { auctionId: string } }
  | { screen: 'OrderDetail'; params: { orderId: string } }
  | { screen: 'SellerApplication'; params?: undefined };

export type NotificationTone = 'danger' | 'primary' | 'emerald' | 'amber' | 'neutral';

export interface NotificationTypeMeta {
  label: string;
  tone: NotificationTone;
  actionHint: string | null;
}

const TYPE_META_MAP: Record<NotificationType, NotificationTypeMeta> = {
  OUTBID: {
    label: 'Bị vượt giá',
    tone: 'amber',
    actionHint: 'Xem phiên đấu giá',
  },
  AUCTION_WON: {
    label: 'Thắng đấu giá',
    tone: 'emerald',
    actionHint: 'Xem phiên đấu giá',
  },
  AUCTION_ENDED: {
    label: 'Phiên kết thúc',
    tone: 'neutral',
    actionHint: 'Xem phiên đấu giá',
  },
  PAYMENT_SUCCESS: {
    label: 'Thanh toán thành công',
    tone: 'emerald',
    actionHint: 'Xem đơn hàng',
  },
  ORDER_COMPLETED: {
    label: 'Đơn hàng hoàn tất',
    tone: 'emerald',
    actionHint: 'Xem đơn hàng',
  },
  SELLER_APPLICATION_UPDATE: {
    label: 'Hồ sơ người bán',
    tone: 'primary',
    actionHint: 'Xem hồ sơ người bán',
  },
  DEPOSIT_HELD: {
    label: 'Đã giữ tiền cọc',
    tone: 'emerald',
    actionHint: 'Xem phiên đấu giá',
  },
  DEPOSIT_REFUNDED: {
    label: 'Đã hoàn tiền cọc',
    tone: 'primary',
    actionHint: 'Xem phiên đấu giá',
  },
  DEPOSIT_FORFEITED: {
    label: 'Đã tịch thu tiền cọc',
    tone: 'danger',
    actionHint: 'Xem phiên đấu giá',
  },
  FRAUD_ALERT: {
    label: 'Cảnh báo gian lận',
    tone: 'danger',
    actionHint: 'Xem phiên đấu giá',
  },
};

export function getNotificationTypeMeta(type: string | null | undefined): NotificationTypeMeta {
  if (type && type in TYPE_META_MAP) {
    return TYPE_META_MAP[type as NotificationType];
  }
  return {
    label: 'Thông báo',
    tone: 'neutral',
    actionHint: null,
  };
}

function readMetadataId(
  metadata: Record<string, unknown> | null | undefined,
  key: string
): string | null {
  if (!metadata || typeof metadata !== 'object') {
    return null;
  }
  const value = metadata[key];
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

export function isDemoNotification(notification: Notification | null | undefined): boolean {
  return Boolean(readMetadataId(notification?.metadata, 'demoRunId'));
}

/**
 * Resolves destination screen from notification type & metadata:
 * - OUTBID / AUCTION_WON / AUCTION_ENDED -> AuctionRoom (metadata.auctionId)
 * - PAYMENT_SUCCESS -> OrderDetail (metadata.orderId)
 */
export function resolveNotificationTarget(
  notification: Pick<Notification, 'type' | 'metadata'> | null | undefined
): NotificationNavigationTarget | null {
  if (!notification) return null;

  const metadata = notification.metadata;
  const auctionId = readMetadataId(metadata, 'auctionId');
  const orderId = readMetadataId(metadata, 'orderId');

  if (notification.type === 'SELLER_APPLICATION_UPDATE') {
    const appStatus = readMetadataId(metadata, 'status')?.toUpperCase();
    if (appStatus === 'PENDING') {
      return null;
    }
    return { screen: 'SellerApplication' };
  }

  if (notification.type === 'PAYMENT_SUCCESS' || notification.type === 'ORDER_COMPLETED') {
    if (orderId) {
      return { screen: 'OrderDetail', params: { orderId } };
    }
    if (auctionId) {
      return { screen: 'AuctionRoom', params: { auctionId } };
    }
    return null;
  }

  if (
    notification.type === 'OUTBID' ||
    notification.type === 'AUCTION_WON' ||
    notification.type === 'AUCTION_ENDED' ||
    notification.type === 'DEPOSIT_HELD' ||
    notification.type === 'DEPOSIT_REFUNDED' ||
    notification.type === 'DEPOSIT_FORFEITED'
  ) {
    if (auctionId) {
      return { screen: 'AuctionRoom', params: { auctionId } };
    }
    if (notification.type === 'AUCTION_WON' && orderId) {
      return { screen: 'OrderDetail', params: { orderId } };
    }
    return null;
  }

  if (orderId) {
    return { screen: 'OrderDetail', params: { orderId } };
  }
  if (auctionId) {
    return { screen: 'AuctionRoom', params: { auctionId } };
  }
  return null;
}

/**
 * Formats ISO UTC timestamp into natural Vietnamese relative time with safe fallback.
 */
export function formatNotificationTime(isoString: string | null | undefined): string {
  if (!isoString) return 'Chưa cập nhật';

  const date = new Date(isoString);
  const timeMs = date.getTime();
  if (Number.isNaN(timeMs)) {
    return 'Chưa cập nhật';
  }

  const diffMs = Date.now() - timeMs;
  if (diffMs < 0) {
    return formatLocalTime(isoString);
  }

  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return 'Vừa xong';
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return `${diffDays} ngày trước`;

  return formatLocalTime(isoString);
}

