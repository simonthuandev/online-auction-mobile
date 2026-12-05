import { useMemo } from 'react';
import { InfiniteData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  getCategories,
  getProductById,
  getProducts,
  type Category,
  type CategoryPage,
  type Product,
  type ProductPage,
  type ProductStatus,
} from '../../../api/product.api';
import type { AppApiError } from '../../../api/client';

const PRODUCTS_PAGE_SIZE = 12;
const CATEGORIES_PAGE_SIZE = 100;

export interface ProductListFilters {
  categoryId?: string;
  status?: ProductStatus;
  search?: string;
}

export const productKeys = {
  all: ['products'] as const,
  categories: () => [...productKeys.all, 'categories'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filters: ProductListFilters) =>
    [
      ...productKeys.lists(),
      {
        categoryId: filters.categoryId ?? null,
        status: filters.status ?? null,
        search: filters.search?.trim() ?? '',
      },
    ] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
};

/**
 * Fetches public categories via GET /api/categories (since BE has no GET /api/categories/{id})
 * and builds an id -> Category lookup map.
 */
export function useCategoriesQuery() {
  const query = useQuery<CategoryPage, AppApiError>({
    queryKey: productKeys.categories(),
    queryFn: () => getCategories({ page: 1, pageSize: CATEGORIES_PAGE_SIZE }),
    staleTime: 1000 * 60 * 5,
  });

  const categories = useMemo(() => query.data?.items ?? [], [query.data]);

  const categoryMap = useMemo(() => {
    const map: Record<string, Category> = {};
    for (const cat of categories) {
      if (cat?.id) {
        map[cat.id] = cat;
      }
    }
    return map;
  }, [categories]);

  return {
    ...query,
    categories,
    categoryMap,
  };
}

/**
 * Infinite-scroll public product listing via GET /api/products.
 * Deduplicates items across pages by product.id so new items created on Web
 * never cause duplicate rows during pagination.
 */
export function useProductsInfiniteQuery(filters: ProductListFilters) {
  const normalizedSearch = filters.search?.trim() ?? '';

  const query = useInfiniteQuery<
    ProductPage,
    AppApiError,
    InfiniteData<ProductPage, number>,
    ReturnType<typeof productKeys.list>,
    number
  >({
    queryKey: productKeys.list({
      categoryId: filters.categoryId,
      status: filters.status,
      search: normalizedSearch,
    }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getProducts({
        page: pageParam,
        pageSize: PRODUCTS_PAGE_SIZE,
        categoryId: filters.categoryId,
        status: filters.status,
        search: normalizedSearch || undefined,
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
    const merged: Product[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const product of page?.items ?? []) {
        if (product?.id && !seen.has(product.id)) {
          seen.add(product.id);
          merged.push(product);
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
 * Fetches full product details via GET /api/products/{id}.
 * Skips extra retries on 404 Not Found so the Not Found state appears immediately.
 */
export function useProductDetailQuery(productId: string | undefined) {
  return useQuery<Product, AppApiError>({
    queryKey: productKeys.detail(productId ?? ''),
    queryFn: () => getProductById(productId as string),
    enabled: Boolean(productId?.trim()),
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });
}

