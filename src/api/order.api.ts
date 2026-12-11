import { apiClient } from './client';
import type { components, operations } from '../contracts/api.generated';

export type Order = components['schemas']['Order'];
export type OrderPage = components['schemas']['OrderPage'];
export type OrderStatus = Order['status'];

export type GetOrdersParams =
  operations['order_get__api_orders']['parameters']['query'];

export async function getOrders(params?: GetOrdersParams): Promise<OrderPage> {
  const cleanParams: Record<string, string | number> = {};
  if (params?.page) cleanParams.page = params.page;
  if (params?.pageSize) cleanParams.pageSize = params.pageSize;
  if (params?.status?.trim()) cleanParams.status = params.status.trim();
  if (params?.search?.trim()) cleanParams.search = params.search.trim();

  const response = await apiClient.get<OrderPage>('/api/orders', {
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

export async function getOrderById(id: string): Promise<Order> {
  const response = await apiClient.get<Order>(
    `/api/orders/${encodeURIComponent(id)}`
  );
  return response.data;
}

