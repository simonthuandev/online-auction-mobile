import type { Order } from '../../../api/order.api';
import { addVnd, isPositiveVnd, isValidVnd, subtractVnd } from '../../../lib/money';

export function formatShortOrderCode(id: string | null | undefined): string {
  if (!id || typeof id !== 'string') return '#ORD-N/A';
  return `#ORD-${id.trim().slice(0, 8).toUpperCase()}`;
}

export function formatShortPaymentCode(id: string | null | undefined): string {
  if (!id || typeof id !== 'string') return '#PAY-N/A';
  return `#PAY-${id.trim().slice(0, 8).toUpperCase()}`;
}

export function isOrderBuyer(
  order: Pick<Order, 'buyerId'> | null | undefined,
  currentUserId: string | null | undefined
): boolean {
  if (!order?.buyerId || !currentUserId) return false;
  return order.buyerId === currentUserId;
}

export function getOrderRoleLabel(
  order: Pick<Order, 'buyerId' | 'sellerId'> | null | undefined,
  currentUserId: string | null | undefined
): 'Đơn mua' | 'Đơn bán' {
  return isOrderBuyer(order, currentUserId) ? 'Đơn mua' : 'Đơn bán';
}

/**
 * Returns remaining payableAmount using BigInt (totalAmount - depositAmount).
 */
export function getOrderPayableAmount(
  order: Pick<Order, 'totalAmount' | 'depositAmount' | 'payableAmount'> | null | undefined
): string {
  if (!order) return '0';
  if (order.payableAmount && isValidVnd(order.payableAmount)) {
    return order.payableAmount;
  }
  const total = order.totalAmount && isValidVnd(order.totalAmount) ? order.totalAmount : '0';
  const deposit =
    order.depositAmount && isValidVnd(order.depositAmount) ? order.depositAmount : '0';
  if (!isPositiveVnd(deposit)) {
    return total;
  }
  try {
    return subtractVnd(total, deposit);
  } catch {
    return total;
  }
}

/**
 * Sums remaining payableAmount across buyer's PENDING_PAYMENT orders safely using BigInt.
 */
export function sumPendingBuyerOrdersTotal(
  orders: Order[],
  currentUserId: string | null | undefined
): { total: string; count: number } {
  let total = '0';
  let count = 0;

  for (const order of orders ?? []) {
    if (
      order?.status === 'PENDING_PAYMENT' &&
      isOrderBuyer(order, currentUserId)
    ) {
      count += 1;
      try {
        total = addVnd(total, getOrderPayableAmount(order));
      } catch {
        // Ignore malformed amount string safely
      }
    }
  }

  return { total, count };
}

export function isVnpayEnabled(): boolean {
  return process.env.EXPO_PUBLIC_ENABLE_VNPAY === 'true';
}

