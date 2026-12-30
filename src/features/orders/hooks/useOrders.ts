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
  getOrderById,
  getOrders,
  type Order,
  type OrderPage,
  type OrderStatus,
} from '../../../api/order.api';
import {
  createPayment,
  getPaymentByOrderId,
  type CreatePaymentRequest,
  type Payment,
} from '../../../api/payment.api';
import type { AppApiError } from '../../../api/client';
import { showToast } from '../../../components';

const ORDERS_PAGE_SIZE = 15;

export type OrderStatusFilter = OrderStatus | 'ALL';

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (status: OrderStatusFilter) => [...orderKeys.lists(), { status }] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  payment: (orderId: string) => [...orderKeys.all, 'payment', orderId] as const,
};

/**
 * Paginated list of orders (buyer or seller) via GET /api/orders.
 */
export function useOrdersInfiniteQuery(status: OrderStatusFilter, enabled: boolean) {
  const query = useInfiniteQuery<
    OrderPage,
    AppApiError,
    InfiniteData<OrderPage, number>,
    ReturnType<typeof orderKeys.list>,
    number
  >({
    queryKey: orderKeys.list(status),
    initialPageParam: 1,
    enabled,
    refetchOnMount: 'always',
    queryFn: ({ pageParam }) =>
      getOrders({
        page: pageParam,
        pageSize: ORDERS_PAGE_SIZE,
        status: status === 'ALL' ? undefined : status,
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
    const merged: Order[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const order of page?.items ?? []) {
        if (order?.id && !seen.has(order.id)) {
          seen.add(order.id);
          merged.push(order);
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
 * Fetches full order details via GET /api/orders/{id}.
 */
export function useOrderDetailQuery(orderId: string | undefined, enabled: boolean) {
  return useQuery<Order, AppApiError>({
    queryKey: orderKeys.detail(orderId ?? ''),
    queryFn: () => getOrderById(orderId as string),
    enabled: enabled && Boolean(orderId?.trim()),
    retry: (failureCount, error) =>
      error?.status !== 404 && error?.status !== 403 && failureCount < 2,
  });
}

/**
 * Fetches current payment record for an order (returns null cleanly on 404).
 */
export function useOrderPaymentQuery(orderId: string | undefined, enabled: boolean) {
  return useQuery<Payment | null, AppApiError>({
    queryKey: orderKeys.payment(orderId ?? ''),
    queryFn: () => getPaymentByOrderId(orderId as string),
    enabled: enabled && Boolean(orderId?.trim()),
    retry: (failureCount, error) =>
      error?.status !== 404 && error?.status !== 403 && failureCount < 2,
  });
}

/**
 * Initiates CARD / COD / VNPay payment via POST /api/payments with Idempotency-Key.
 */
export function useCreatePaymentMutation(orderId: string) {
  const queryClient = useQueryClient();

  return useMutation<Payment, AppApiError, Omit<CreatePaymentRequest, 'orderId'>>({
    mutationFn: ({ paymentMethod, idempotencyKey, cardId }) =>
      createPayment({ orderId, paymentMethod, idempotencyKey, cardId }),
    onSuccess: (payment, variables) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      queryClient.setQueryData(orderKeys.payment(orderId), payment);

      if (variables.paymentMethod === 'COD') {
        showToast({
          type: 'success',
          title: 'Đã tạo yêu cầu thanh toán COD',
          message: 'Vui lòng chờ quản trị viên xác nhận thu tiền COD khi giao hàng.',
        });
      } else if (variables.paymentMethod === 'CARD') {
        showToast({
          type: 'success',
          title: 'Thanh toán bằng thẻ thành công',
          message: 'Đơn hàng đã chuyển sang trạng thái chờ giao hàng.',
        });
      }

      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
    onError: (error) => {
      if (error?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: orderKeys.payment(orderId) });
        void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
        void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
        showToast({
          type: 'info',
          title: 'Trạng thái thanh toán đã thay đổi',
          message: 'Hệ thống đã tải lại trạng thái mới nhất cho đơn hàng.',
        });
        return;
      }

      showToast({
        type: 'error',
        title: 'Không thể tạo thanh toán',
        message:
          error?.status === 501
            ? 'Cổng thanh toán VNPay chưa được cấu hình — vui lòng chọn thanh toán COD.'
            : error?.message || 'Vui lòng thử lại sau.',
      });
    },
  });
}

