import type { Auction, Bid } from '../../../api/auction.api';

/**
 * Mock fixtures strictly matching contracts/openapi/auction.json
 * for isolated UI preview and defensive testing.
 */
export const MOCK_AUCTIONS: Auction[] = [
  {
    id: 'auc-11111111-1111-4111-8111-111111111101',
    productId: 'prod-11111111-1111-4111-8111-111111111101',
    sellerId: 'seller-22222222-2222-4222-8222-222222222201',
    productTitle: 'Rolex Submariner Date 16610 Vành Bezel Đen (1998)',
    productThumbnail: null,
    startingPrice: '10000000',
    currentPrice: '15500000',
    bidIncrement: '500000',
    currency: 'VND',
    startTime: new Date(Date.now() - 30 * 60_000).toISOString(),
    endTime: new Date(Date.now() + 15 * 60_000).toISOString(),
    status: 'ACTIVE',
    version: 3,
    leadingBidderId: 'user-33333333-3333-4333-8333-333333333301',
    winnerId: null,
    finalPrice: null,
  },
  {
    id: 'auc-11111111-1111-4111-8111-111111111102',
    productId: 'prod-11111111-1111-4111-8111-111111111102',
    sellerId: 'seller-22222222-2222-4222-8222-222222222201',
    productTitle: 'Chén trà Tenmoku cổ men lông thỏ',
    productThumbnail: null,
    startingPrice: '18000000',
    currentPrice: '18000000',
    bidIncrement: '500000',
    currency: 'VND',
    startTime: new Date(Date.now() + 45 * 60_000).toISOString(),
    endTime: new Date(Date.now() + 120 * 60_000).toISOString(),
    status: 'PENDING',
    version: 1,
    leadingBidderId: null,
    winnerId: null,
    finalPrice: null,
  },
];

export const MOCK_BIDS: Bid[] = [
  {
    id: 'bid-11111111-1111-4111-8111-111111111101',
    auctionId: MOCK_AUCTIONS[0].id,
    bidderId: 'user-33333333-3333-4333-8333-333333333301',
    amount: '15500000',
    createdAt: new Date(Date.now() - 60_000).toISOString(),
  },
  {
    id: 'bid-11111111-1111-4111-8111-111111111102',
    auctionId: MOCK_AUCTIONS[0].id,
    bidderId: 'user-33333333-3333-4333-8333-333333333302',
    amount: '15000000',
    createdAt: new Date(Date.now() - 180_000).toISOString(),
  },
];

