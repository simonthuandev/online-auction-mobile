import { apiClient } from './client';
import type { components, operations } from '../contracts/api.generated';

export type Auction = components['schemas']['Auction'];
export type AuctionPage = components['schemas']['AuctionPage'];
export type AuctionStatus = Auction['status'];
export type Bid = components['schemas']['Bid'];
export type BidPage = components['schemas']['BidPage'];

export type GetAuctionsParams =
  operations['auction_get__api_auctions']['parameters']['query'];

export type GetSellerAuctionsParams =
  operations['auction_get__api_seller_auctions']['parameters']['query'];

export type GetAuctionBidsParams =
  operations['auction_get__api_auctions_id_bids']['parameters']['query'];

async function fetchAuctionPage(
  endpoint: '/api/auctions' | '/api/seller/auctions',
  params?: GetAuctionsParams | GetSellerAuctionsParams
): Promise<AuctionPage> {
  const cleanParams: Record<string, string | number> = {};
  if (params?.page) cleanParams.page = params.page;
  if (params?.pageSize) cleanParams.pageSize = params.pageSize;
  if (params?.status?.trim()) cleanParams.status = params.status.trim();
  if (params?.search?.trim()) cleanParams.search = params.search.trim();
  if (params && 'categoryId' in params && params.categoryId?.trim()) {
    cleanParams.categoryId = params.categoryId.trim();
  }

  const response = await apiClient.get<AuctionPage>(endpoint, {
    params: cleanParams,
  });

  const data = response.data;
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    page: typeof data?.page === 'number' ? data.page : params?.page ?? 1,
    pageSize: typeof data?.pageSize === 'number' ? data.pageSize : params?.pageSize ?? 20,
    total: typeof data?.total === 'number' ? data.total : 0,
  };
}

export async function getAuctions(params?: GetAuctionsParams): Promise<AuctionPage> {
  return fetchAuctionPage('/api/auctions', params);
}

export async function getSellerAuctions(
  params?: GetSellerAuctionsParams
): Promise<AuctionPage> {
  return fetchAuctionPage('/api/seller/auctions', params);
}

export async function getAuctionById(id: string): Promise<Auction> {
  const response = await apiClient.get<Auction>(
    `/api/auctions/${encodeURIComponent(id)}`
  );
  return response.data;
}

export async function getAuctionBids(
  id: string,
  params?: GetAuctionBidsParams
): Promise<BidPage> {
  const cleanParams: Record<string, string | number> = {};
  if (params?.page) cleanParams.page = params.page;
  if (params?.pageSize) cleanParams.pageSize = params.pageSize;

  const response = await apiClient.get<BidPage>(
    `/api/auctions/${encodeURIComponent(id)}/bids`,
    { params: cleanParams }
  );

  const data = response.data;
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    page: typeof data?.page === 'number' ? data.page : params?.page ?? 1,
    pageSize: typeof data?.pageSize === 'number' ? data.pageSize : params?.pageSize ?? 20,
    total: typeof data?.total === 'number' ? data.total : 0,
  };
}

export interface PlaceBidRequest {
  auctionId: string;
  amount: string;
  idempotencyKey: string;
}

export async function placeBid({
  auctionId,
  amount,
  idempotencyKey,
}: PlaceBidRequest): Promise<Bid> {
  const response = await apiClient.post<Bid>(
    `/api/auctions/${encodeURIComponent(auctionId)}/bids`,
    { amount },
    {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    }
  );
  return response.data;
}

