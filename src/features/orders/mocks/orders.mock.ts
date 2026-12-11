import type { Order } from '../../../api/order.api';
import type { Payment } from '../../../api/payment.api';

/**
 * Mock fixtures strictly matching contracts/openapi/order.json & payment.json.
 */
export const MOCK_ORDERS: Order[] = [
  {
    id: 'ord-11111111-1111-4111-8111-111111111101',
    auctionId: 'auc-11111111-1111-4111-8111-111111111101',
    productId: 'prod-11111111-1111-4111-8111-111111111101',
    buyerId: '22222222-2222-4222-8222-222222222201',
    sellerId: '22222222-2222-4222-8222-222222222202',
    totalAmount: '15500000',
    currency: 'VND',
    status: 'PENDING_PAYMENT',
    productTitle: 'Rolex Submariner Date 16610 Vành Bezel Đen (1998)',
    productThumbnail: null,
  },
  {
    id: 'ord-11111111-1111-4111-8111-111111111102',
    auctionId: 'auc-11111111-1111-4111-8111-111111111102',
    productId: 'prod-11111111-1111-4111-8111-111111111102',
    buyerId: '22222222-2222-4222-8222-222222222201',
    sellerId: '22222222-2222-4222-8222-222222222202',
    totalAmount: '8200000',
    currency: 'VND',
    status: 'PAID',
    productTitle: 'Máy ảnh Leica M3 kèm Lens Summicron 50mm f/2',
    productThumbnail: null,
  },
];

export const MOCK_PAYMENT: Payment = {
  id: 'pay-11111111-1111-4111-8111-111111111101',
  orderId: MOCK_ORDERS[0].id,
  userId: MOCK_ORDERS[0].buyerId,
  amount: MOCK_ORDERS[0].totalAmount,
  currency: 'VND',
  status: 'PENDING',
  paymentUrl: null,
};

