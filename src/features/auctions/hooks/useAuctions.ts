import { useMemo } from 'react';
import {
  InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import {
  getAuctionBids,
  getAuctionById,
  getAuctionDepositStatus,
  getAuctions,
  placeBid,
  type Auction,
  type AuctionPage,
  type AuctionSort,
  type AuctionStatus,
  type Bid,
  type BidPage,
  type MyAuctionDepositStatus,
  type PlaceBidRequest,
} from '../../../api/auction.api';
import type { AppApiError } from '../../../api/client';
import { showToast } from '../../../components';
import { formatVnd } from '../../../lib/money';

const AUCTIONS_PAGE_SIZE = 15;
const BIDS_PAGE_SIZE = 20;

export type AuctionTabStatus = 'ALL' | Extract<AuctionStatus, 'ACTIVE' | 'PENDING' | 'ENDED'>;

export interface AuctionListFilters {
  status: AuctionTabStatus;
  search?: string;
  categoryId?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: AuctionSort;
}

export const auctionKeys = {
  all: ['auctions'] as const,
  lists: () => [...auctionKeys.all, 'list'] as const,
  list: (filters: AuctionListFilters) =>
    [
      ...auctionKeys.lists(),
      {
        status: filters.status,
        search: filters.search?.trim() ?? '',
        categoryId: filters.categoryId ?? null,
        minPrice: filters.minPrice?.trim() || null,
        maxPrice: filters.maxPrice?.trim() || null,
        sort: filters.sort ?? 'newest',
      },
    ] as const,
  details: () => [...auctionKeys.all, 'detail'] as const,
  detail: (id: string) => [...auctionKeys.details(), id] as const,
  bids: (id: string) => [...auctionKeys.all, 'bids', id] as const,
  depositStatus: (id: string) => [...auctionKeys.all, 'depositStatus', id] as const,
};

/**
 * GET /api/auctions/{id}/deposit-status (field `depositStatus`, not `status`).
 * Only enabled for authenticated users on auctions that require a deposit.
 */
export function useAuctionDepositStatusQuery(
  auctionId: string | undefined,
  enabled: boolean
) {
  return useQuery<MyAuctionDepositStatus, AppApiError>({
    queryKey: auctionKeys.depositStatus(auctionId ?? ''),
    queryFn: () => getAuctionDepositStatus(auctionId as string),
    enabled: enabled && Boolean(auctionId?.trim()),
    staleTime: 15_000,
    retry: (failureCount, error) =>
      error?.status !== 404 && error?.status !== 403 && failureCount < 2,
  });
}

/**
 * Infinite-scroll query for GET /api/auctions with status tab, search, category, price range & sort.
 */
export function useAuctionsInfiniteQuery(
  filters: AuctionListFilters,
  options?: { refetchIntervalMs?: number | false }
) {
  const normalizedSearch = filters.search?.trim() ?? '';
  const normalizedMinPrice = filters.minPrice?.trim() || undefined;
  const normalizedMaxPrice = filters.maxPrice?.trim() || undefined;

  const query = useInfiniteQuery<
    AuctionPage,
    AppApiError,
    InfiniteData<AuctionPage, number>,
    ReturnType<typeof auctionKeys.list>,
    number
  >({
    queryKey: auctionKeys.list({
      status: filters.status,
      search: normalizedSearch,
      categoryId: filters.categoryId,
      minPrice: normalizedMinPrice,
      maxPrice: normalizedMaxPrice,
      sort: filters.sort,
    }),
    initialPageParam: 1,
    refetchOnMount: 'always',
    refetchInterval: options?.refetchIntervalMs ?? false,
    queryFn: ({ pageParam }) =>
      getAuctions({
        page: pageParam,
        pageSize: AUCTIONS_PAGE_SIZE,
        status: filters.status === 'ALL' ? undefined : filters.status,
        search: normalizedSearch || undefined,
        categoryId: filters.categoryId || undefined,
        minPrice: normalizedMinPrice,
        maxPrice: normalizedMaxPrice,
        sort: filters.sort,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = (allPages ?? []).reduce(
        (sum, page) => sum + (page?.items?.length ?? 0),
        0
      );
      const total = lastPage?.total ?? 0;
      if (loadedCount < total) {
        return (lastPage?.page ?? allPages.length) + 1;
      }
      return undefined;
    },
  });

  const items = useMemo(() => {
    const seen = new Set<string>();
    const merged: Auction[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const auction of page?.items ?? []) {
        if (auction?.id && !seen.has(auction.id)) {
          seen.add(auction.id);
          merged.push(auction);
        }
      }
    }
    return merged;
  }, [query.data]);

  const total = query.data?.pages?.[0]?.total ?? 0;

  return {
    ...query,
    items,
    total,
  };
}

/**
 * Fetches full auction detail via GET /api/auctions/{id}.
 */
export function useAuctionDetailQuery(auctionId: string | undefined) {
  return useQuery<Auction, AppApiError>({
    queryKey: auctionKeys.detail(auctionId ?? ''),
    queryFn: () => getAuctionById(auctionId as string),
    enabled: Boolean(auctionId?.trim()),
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });
}

/**
 * Paginated bid history via GET /api/auctions/{id}/bids (newest bid at index 0).
 */
export function useAuctionBidsInfiniteQuery(auctionId: string | undefined) {
  const query = useInfiniteQuery<
    BidPage,
    AppApiError,
    InfiniteData<BidPage, number>,
    ReturnType<typeof auctionKeys.bids>,
    number
  >({
    queryKey: auctionKeys.bids(auctionId ?? ''),
    initialPageParam: 1,
    enabled: Boolean(auctionId?.trim()),
    queryFn: ({ pageParam }) =>
      getAuctionBids(auctionId as string, {
        page: pageParam,
        pageSize: BIDS_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = (allPages ?? []).reduce(
        (sum, page) => sum + (page?.items?.length ?? 0),
        0
      );
      const total = lastPage?.total ?? 0;
      if (loadedCount < total) {
        return (lastPage?.page ?? allPages.length) + 1;
      }
      return undefined;
    },
  });

  const bids = useMemo(() => {
    const seen = new Set<string>();
    const merged: Bid[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const bid of page?.items ?? []) {
        if (bid?.id && !seen.has(bid.id)) {
          seen.add(bid.id);
          merged.push(bid);
        }
      }
    }
    return merged;
  }, [query.data]);

  const totalBids = query.data?.pages?.[0]?.total ?? bids.length;

  return {
    ...query,
    bids,
    totalBids,
  };
}

/**
 * Places a bid via POST /api/auctions/{id}/bids with Idempotency-Key.
 * Triggers success haptic feedback and refreshes auction + bid caches.
 */
export function usePlaceBidMutation(auctionId: string) {
  const queryClient = useQueryClient();

  return useMutation<Bid, AppApiError, Omit<PlaceBidRequest, 'auctionId'>>({
    mutationFn: ({ amount, idempotencyKey }) =>
      placeBid({ auctionId, amount, idempotencyKey }),
    onSuccess: (createdBid) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      // Optimistically prepend newly created bid into bids cache (deduped)
      queryClient.setQueryData<InfiniteData<BidPage, number>>(
        auctionKeys.bids(auctionId),
        (existing) => {
          if (!existing || !existing.pages?.length) {
            return existing;
          }
          const exists = existing.pages.some((p) =>
            (p.items ?? []).some((b) => b.id === createdBid.id)
          );
          if (exists) {
            return existing;
          }
          return {
            ...existing,
            pages: existing.pages.map((page, idx) =>
              idx === 0
                ? {
                    ...page,
                    items: [createdBid, ...(page.items ?? [])],
                    total: (page.total ?? 0) + 1,
                  }
                : { ...page, total: (page.total ?? 0) + 1 }
            ),
          };
        }
      );

      showToast({
        type: 'success',
        title: 'Đặt giá thành công',
        message: `Bạn đã đặt mức giá ${formatVnd(createdBid?.amount)}.`,
      });

      void queryClient.invalidateQueries({ queryKey: auctionKeys.detail(auctionId) });
      void queryClient.invalidateQueries({ queryKey: auctionKeys.bids(auctionId) });
      void queryClient.invalidateQueries({ queryKey: auctionKeys.lists() });
    },
    onError: (error) => {
      if (error?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: auctionKeys.detail(auctionId) });
        void queryClient.invalidateQueries({ queryKey: auctionKeys.bids(auctionId) });
      }
      if (isDepositRequiredError(error)) {
        void queryClient.invalidateQueries({ queryKey: auctionKeys.depositStatus(auctionId) });
      }
    },
  });
}

/**
 * Detects `403` with `details.reason === 'DEPOSIT_REQUIRED'` from POST /api/auctions/{id}/bids.
 */
export function isDepositRequiredError(error: AppApiError | null | undefined): boolean {
  if (!error) return false;
  const reason = (error.details as Record<string, unknown> | undefined)?.reason;
  return (
    reason === 'DEPOSIT_REQUIRED' ||
    (error.status === 403 && error.code === 'DEPOSIT_REQUIRED')
  );
}

