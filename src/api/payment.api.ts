import { apiClient, AppApiError } from './client';
import type { components, operations } from '../contracts/api.generated';

export type Payment = components['schemas']['Payment'];
export type PaymentStatus = Payment['status'];
export type SavedCard = components['schemas']['SavedCard'];
export type SavedCardList = components['schemas']['SavedCardList'];
export type AuctionDeposit = components['schemas']['AuctionDeposit'];
export type AuctionDepositPage = components['schemas']['AuctionDepositPage'];
export type DepositStatus = AuctionDeposit['status'];

export type CreatePaymentBody = NonNullable<
  operations['payment_post__api_payments']['requestBody']
>['content']['application/json'];

export type PaymentMethod = CreatePaymentBody['paymentMethod'];

export type AddSavedCardPayload = NonNullable<
  operations['payment_post__api_payment-methods_cards']['requestBody']
>['content']['application/json'];

export type GetMyDepositsParams =
  operations['payment_get__api_deposits_me']['parameters']['query'];

export interface CreatePaymentRequest {
  orderId: string;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
  cardId?: string;
}

export interface CreateDepositRequest {
  auctionId: string;
  cardId: string;
  idempotencyKey: string;
}

export interface VnpayReturnResponse {
  RspCode: string;
  Message: string;
}

/**
 * Fetches current payment attempt for an order.
 * Returns null cleanly when BE responds 404 (no payment created yet).
 */
export async function getPaymentByOrderId(orderId: string): Promise<Payment | null> {
  try {
    const response = await apiClient.get<Payment>(
      `/api/payments/order/${encodeURIComponent(orderId)}`
    );
    return response.data ?? null;
  } catch (error) {
    if (error instanceof AppApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Creates a payment attempt via POST /api/payments with required Idempotency-Key header.
 * Body strictly contains only { orderId, paymentMethod } per OpenAPI contract.
 */
export async function createPayment({
  orderId,
  paymentMethod,
  idempotencyKey,
  cardId,
}: CreatePaymentRequest): Promise<Payment> {
  const body: CreatePaymentBody = {
    orderId,
    paymentMethod,
    ...(cardId ? { cardId } : {}),
  };

  const response = await apiClient.post<Payment>('/api/payments', body, {
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  });
  return response.data;
}

export async function getSavedCards(): Promise<SavedCard[]> {
  const response = await apiClient.get<SavedCardList>('/api/payment-methods/cards');
  return Array.isArray(response.data?.items) ? response.data.items : [];
}

export async function addSavedCard(payload: AddSavedCardPayload): Promise<SavedCard> {
  const response = await apiClient.post<SavedCard>('/api/payment-methods/cards', payload);
  return response.data;
}

export async function deleteSavedCard(id: string): Promise<void> {
  await apiClient.delete(`/api/payment-methods/cards/${encodeURIComponent(id)}`);
}

export async function createDeposit({
  auctionId,
  cardId,
  idempotencyKey,
}: CreateDepositRequest): Promise<AuctionDeposit> {
  const response = await apiClient.post<AuctionDeposit>(
    '/api/deposits',
    { auctionId, cardId },
    {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    }
  );
  return response.data;
}

export async function getMyDeposits(
  params?: GetMyDepositsParams
): Promise<AuctionDepositPage> {
  const cleanParams: Record<string, string | number> = {};
  if (params?.page) cleanParams.page = params.page;
  if (params?.pageSize) cleanParams.pageSize = params.pageSize;
  if (params?.status) cleanParams.status = params.status;

  const response = await apiClient.get<AuctionDepositPage>('/api/deposits/me', {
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

/**
 * Forwards VNPay return query params to backend for signature verification.
 * Read-only; calls GET /api/payments/vnpay/return.
 */
export async function verifyVnpayReturn(
  query: Record<string, string>
): Promise<VnpayReturnResponse> {
  const response = await apiClient.get<VnpayReturnResponse>('/api/payments/vnpay/return', {
    params: query,
  });
  return response.data;
}

