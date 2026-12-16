import { useMemo } from 'react';
import { InfiniteData, useInfiniteQuery } from '@tanstack/react-query';
import {
  getSellerAuctions,
  type Auction,
  type AuctionPage,
  type AuctionStatus,
} from '../../../api/auction.api';
import type { AppApiError } from '../../../api/client';
import {
  getSellerProducts,
  type Product,
  type ProductPage,
  type ProductStatus,
} from '../../../api/product.api';

const SELLER_PAGE_SIZE = 15;

export type SellerProductStatusFilter = ProductStatus | 'ALL';
export type SellerAuctionStatusFilter = AuctionStatus | 'ALL';

export const sellerKeys = {
  all: ['seller'] as const,
  products: () => [...sellerKeys.all, 'products'] as const,
  productList: (status: SellerProductStatusFilter) =>
    [...sellerKeys.products(), { status }] as const,
  auctions: () => [...sellerKeys.all, 'auctions'] as const,
  auctionList: (status: SellerAuctionStatusFilter) =>
    [...sellerKeys.auctions(), { status }] as const,
};

interface PaginatedResult<T extends { id: string }> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

function getNextSellerPageParam<T extends { id: string }>(
  lastPage: PaginatedResult<T>,
  allPages: PaginatedResult<T>[]
): number | undefined {
  const loadedCount = (allPages ?? []).reduce(
    (sum, page) => sum + (page?.items?.length ?? 0),
    0
  );
  const total = lastPage?.total ?? 0;
  if (loadedCount < total) {
    return (lastPage?.page ?? allPages.length) + 1;
  }
  return undefined;
}

function mergeUniqueById<T extends { id: string }>(
  pages: PaginatedResult<T>[] | undefined
): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const page of pages ?? []) {
    for (const item of page?.items ?? []) {
      if (item?.id && !seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
  }
  return merged;
}

function shouldRetrySellerQuery(failureCount: number, error: AppApiError): boolean {
  return error?.status !== 401 && error?.status !== 403 && failureCount < 2;
}

/**
 * Paginated list of the signed-in seller's products (including DRAFT) via GET /api/seller/products.
 */
export function useSellerProductsInfiniteQuery(
  status: SellerProductStatusFilter,
  enabled: boolean
) {
  const query = useInfiniteQuery<
    ProductPage,
    AppApiError,
    InfiniteData<ProductPage, number>,
    ReturnType<typeof sellerKeys.productList>,
    number
  >({
    queryKey: sellerKeys.productList(status),
    initialPageParam: 1,
    enabled,
    retry: shouldRetrySellerQuery,
    queryFn: ({ pageParam }) =>
      getSellerProducts({
        page: pageParam,
        pageSize: SELLER_PAGE_SIZE,
        status: status === 'ALL' ? undefined : status,
      }),
    getNextPageParam: getNextSellerPageParam,
  });

  const items = useMemo<Product[]>(
    () => mergeUniqueById(query.data?.pages),
    [query.data]
  );

  const total = query.data?.pages?.[0]?.total ?? 0;

  return {
    ...query,
    items,
    total,
  };
}

/**
 * Paginated list of the signed-in seller's auctions (including INITIALIZING & CANCELLED) via GET /api/seller/auctions.
 */
export function useSellerAuctionsInfiniteQuery(
  status: SellerAuctionStatusFilter,
  enabled: boolean
) {
  const query = useInfiniteQuery<
    AuctionPage,
    AppApiError,
    InfiniteData<AuctionPage, number>,
    ReturnType<typeof sellerKeys.auctionList>,
    number
  >({
    queryKey: sellerKeys.auctionList(status),
    initialPageParam: 1,
    enabled,
    retry: shouldRetrySellerQuery,
    queryFn: ({ pageParam }) =>
      getSellerAuctions({
        page: pageParam,
        pageSize: SELLER_PAGE_SIZE,
        status: status === 'ALL' ? undefined : status,
      }),
    getNextPageParam: getNextSellerPageParam,
  });

  const items = useMemo<Auction[]>(
    () => mergeUniqueById(query.data?.pages),
    [query.data]
  );

  const total = query.data?.pages?.[0]?.total ?? 0;

  return {
    ...query,
    items,
    total,
  };
}
