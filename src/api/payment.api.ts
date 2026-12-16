import { apiClient, AppApiError } from './client';
import type { components, operations } from '../contracts/api.generated';

export type Payment = components['schemas']['Payment'];
export type PaymentStatus = Payment['status'];

export type CreatePaymentBody = NonNullable<
  operations['payment_post__api_payments']['requestBody']
>['content']['application/json'];

export type PaymentMethod = CreatePaymentBody['paymentMethod'];

export interface CreatePaymentRequest {
  orderId: string;
  paymentMethod: PaymentMethod;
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
}: CreatePaymentRequest): Promise<Payment> {
  const body: CreatePaymentBody = {
    orderId,
    paymentMethod,
  };

  const response = await apiClient.post<Payment>('/api/payments', body, {
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  });
  return response.data;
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

