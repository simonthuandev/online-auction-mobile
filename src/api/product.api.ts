import { apiClient } from './client';
import type { components, operations } from '../contracts/api.generated';

export type Category = components['schemas']['Category'];
export type CategoryPage = components['schemas']['CategoryPage'];
export type Product = components['schemas']['Product'];
export type ProductPage = components['schemas']['ProductPage'];
export type ProductStatus = Product['status'];
export type ProductCondition = Product['condition'];
export type ProductImage = Product['images'][number];
export type ProductSpecification = components['schemas']['ProductSpecification'];
export type ProductAppraisal = components['schemas']['ProductAppraisal'];

export type GetCategoriesParams =
  operations['product_get__api_categories']['parameters']['query'];

export type GetProductsParams =
  operations['product_get__api_products']['parameters']['query'];

export type ProductSort = NonNullable<GetProductsParams>['sort'];

export type GetSellerProductsParams =
  operations['product_get__api_seller_products']['parameters']['query'];

export async function getCategories(params?: GetCategoriesParams): Promise<CategoryPage> {
  const cleanParams: Record<string, string | number> = {};
  if (params?.page) cleanParams.page = params.page;
  if (params?.pageSize) cleanParams.pageSize = params.pageSize;
  if (params?.search?.trim()) cleanParams.search = params.search.trim();

  const response = await apiClient.get<CategoryPage>('/api/categories', {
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

async function fetchProductPage(
  endpoint: '/api/products' | '/api/seller/products',
  params?: GetProductsParams | GetSellerProductsParams
): Promise<ProductPage> {
  const cleanParams: Record<string, string | number> = {};
  if (params?.page) cleanParams.page = params.page;
  if (params?.pageSize) cleanParams.pageSize = params.pageSize;
  if (params?.categoryId?.trim()) cleanParams.categoryId = params.categoryId.trim();
  if (params?.status?.trim()) cleanParams.status = params.status.trim();
  if (params?.search?.trim()) cleanParams.search = params.search.trim();
  if (params && 'sellerId' in params && params.sellerId?.trim()) {
    cleanParams.sellerId = params.sellerId.trim();
  }
  if (params && 'condition' in params && params.condition) {
    cleanParams.condition = params.condition;
  }
  if (params && 'hasAppraisal' in params && params.hasAppraisal) {
    cleanParams.hasAppraisal = params.hasAppraisal;
  }
  if (params && 'sort' in params && params.sort) {
    cleanParams.sort = params.sort;
  }

  const response = await apiClient.get<ProductPage>(endpoint, {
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

export async function getProducts(params?: GetProductsParams): Promise<ProductPage> {
  return fetchProductPage('/api/products', params);
}

export async function getSellerProducts(
  params?: GetSellerProductsParams
): Promise<ProductPage> {
  return fetchProductPage('/api/seller/products', params);
}

export async function getProductById(id: string): Promise<Product> {
  const response = await apiClient.get<Product>(
    `/api/products/${encodeURIComponent(id)}`
  );
  return response.data;
}

