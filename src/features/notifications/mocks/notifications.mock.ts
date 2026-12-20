import type { Notification } from '../../../api/notification.api';

/**
 * Mock fixtures strictly matching contracts/openapi/notification.json
 * for isolated UI preview and defensive testing when backend is offline.
 */
export const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    userId: '22222222-2222-4222-8222-222222222201',
    title: 'Bạn đã thắng phiên đấu giá',
    message:
      'Chúc mừng! Bạn thắng Rolex Submariner Date 16610 với giá 15.500.000 ₫. Vui lòng vào mục Đơn hàng để hoàn tất thanh toán.',
    type: 'AUCTION_WON',
    isRead: false,
    metadata: {
      auctionId: 'demo-auc-001',
      orderId: 'demo-ord-001',
    },
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    userId: '22222222-2222-4222-8222-222222222201',
    title: 'Bạn đã bị vượt giá',
    message:
      'Có người đặt giá cao hơn ở phiên Máy ảnh Leica M6 TTL. Giá hiện tại 42.500.000 ₫.',
    type: 'OUTBID',
    isRead: false,
    metadata: {
      auctionId: 'demo-auc-002',
    },
    createdAt: new Date(Date.now() - 60 * 60_000).toISOString(),
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    userId: '22222222-2222-4222-8222-222222222201',
    title: 'Phiên đấu giá đã kết thúc',
    message: 'Phiên đấu giá Bàn phím cơ Custom TGR Jane V2 đã kết thúc.',
    type: 'AUCTION_ENDED',
    isRead: false,
    metadata: {
      auctionId: 'demo-auc-003',
    },
    createdAt: new Date(Date.now() - 2 * 60 * 60_000).toISOString(),
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    userId: '22222222-2222-4222-8222-222222222201',
    title: 'Thanh toán đơn hàng thành công',
    message: 'Đơn hàng #ORD-97105 đã được xác nhận thanh toán thành công.',
    type: 'PAYMENT_SUCCESS',
    isRead: true,
    metadata: {
      orderId: 'demo-ord-002',
      paymentId: 'demo-pay-001',
    },
    createdAt: new Date(Date.now() - 26 * 60 * 60_000).toISOString(),
  },
];

