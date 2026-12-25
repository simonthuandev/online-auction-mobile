import type { Payment, PaymentMethod } from '../../../api/payment.api';

const SAFE_HTTP_URL_REGEX = /^https?:\/\/[^\s]+$/i;
const UUID_EXACT_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_EMBEDDED_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * Validates that a URL is a non-empty http:// or https:// URL.
 */
export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  return SAFE_HTTP_URL_REGEX.test(url.trim());
}

/**
 * Resolves the authoritative payment method (`VNPAY` or `COD`).
 * Prefers `payment.paymentMethod` from backend contract before falling back to `paymentUrl`.
 * Returns `null` when undetermined so a VNPay attempt missing a URL is never mislabeled as COD.
 */
export function resolvePaymentMethod(
  payment: Payment | null | undefined
): PaymentMethod | null {
  if (!payment) return null;
  if (payment.paymentMethod === 'VNPAY' || payment.paymentMethod === 'COD') {
    return payment.paymentMethod;
  }
  if (isSafeHttpUrl(payment.paymentUrl)) {
    return 'VNPAY';
  }
  return null;
}

/**
 * Checks whether a payment attempt is expired either by backend status or `expiresAt`.
 */
export function isPaymentExpired(payment: Payment | null | undefined): boolean {
  if (!payment) return false;
  if (payment.status === 'EXPIRED') return true;
  if (payment.status === 'PENDING' && payment.expiresAt) {
    const expiryMs = new Date(payment.expiresAt).getTime();
    if (!Number.isNaN(expiryMs) && expiryMs <= Date.now()) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true when an order has an unexpired PENDING VNPay payment with a valid checkout URL.
 */
export function hasPendingVnpayUrl(payment: Payment | null | undefined): boolean {
  return Boolean(
    payment &&
      payment.status === 'PENDING' &&
      !isPaymentExpired(payment) &&
      resolvePaymentMethod(payment) === 'VNPAY' &&
      isSafeHttpUrl(payment.paymentUrl)
  );
}

/**
 * Matches VNPay return callback URLs (both Web relay `/payments/vnpay/return`,
 * API `/api/payments/vnpay/return`, and app deep link `auctionapp://payment-return`).
 * Strips #hash and ?query first so query params like vnp_ReturnUrl on the checkout page never match.
 */
export function isVnpayReturnUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  const hashIdx = trimmed.indexOf('#');
  const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const queryIdx = withoutHash.indexOf('?');
  const base = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const normalized = base.replace(/\/+$/, '').toLowerCase();

  return (
    normalized.startsWith('auctionapp://payment-return') ||
    normalized.endsWith('/payments/vnpay/return')
  );
}

function safeDecodeQueryComponent(raw: string): string {
  const plusAsSpace = raw.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(plusAsSpace);
  } catch {
    return plusAsSpace;
  }
}

/**
 * Parses query string parameters from a URL safely across both http(s):// and custom schemes.
 */
export function extractQueryParamsFromUrl(url: string): Record<string, string> {
  if (!url || typeof url !== 'string') return {};
  const hashIdx = url.indexOf('#');
  const withoutHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const queryIdx = withoutHash.indexOf('?');
  if (queryIdx < 0) return {};

  const queryString = withoutHash.slice(queryIdx + 1);
  if (!queryString) return {};

  const params: Record<string, string> = {};
  for (const pair of queryString.split('&')) {
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    if (eqIdx < 0) {
      const key = safeDecodeQueryComponent(pair).trim();
      if (key) {
        params[key] = '';
      }
      continue;
    }
    const key = safeDecodeQueryComponent(pair.slice(0, eqIdx)).trim();
    const value = safeDecodeQueryComponent(pair.slice(eqIdx + 1));
    if (key) {
      params[key] = value;
    }
  }
  return params;
}

/**
 * Collects only `vnp_*` query params for GET /api/payments/vnpay/return.
 */
export function extractVnpayParams(
  query: Record<string, string | undefined> | null | undefined
): Record<string, string> {
  if (!query || typeof query !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith('vnp_') && typeof value === 'string') {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Extracts orderId from explicit `orderId` param or embedded UUID in `vnp_OrderInfo`.
 */
export function extractOrderIdFromVnpayParams(
  params: Record<string, string | undefined> | null | undefined
): string | undefined {
  if (!params || typeof params !== 'object') return undefined;

  const directOrderId = params.orderId?.trim();
  if (directOrderId && UUID_EXACT_REGEX.test(directOrderId)) {
    return directOrderId;
  }

  const orderInfo = params.vnp_OrderInfo;
  if (typeof orderInfo === 'string' && orderInfo.trim()) {
    const embeddedMatch = UUID_EMBEDDED_REGEX.exec(orderInfo);
    if (embeddedMatch?.[0]) {
      return embeddedMatch[0];
    }
  }

  return undefined;
}

export function isOrderSettledStatus(status?: string | null): boolean {
  return status === 'PAID' || status === 'COMPLETED';
}

export type VnpayReturnClassificationKind =
  | 'verified_signature'
  | 'invalid_signature'
  | 'not_configured'
  | 'failed';

export interface VnpayReturnClassification {
  kind: VnpayReturnClassificationKind;
  rspCode: string;
  title: string;
  message: string;
}

const VNPAY_FAILURE_MESSAGES: Record<string, string> = {
  '07': 'Giao dịch bị nghi ngờ gian lận bởi ngân hàng phát hành.',
  '09': 'Thẻ hoặc tài khoản chưa đăng ký dịch vụ Internet Banking.',
  '10': 'Xác thực thông tin thẻ/tài khoản không đúng quá số lần quy định.',
  '11': 'Phiên giao dịch VNPay đã hết hạn chờ thanh toán. Bạn có thể quay lại đơn hàng để tạo yêu cầu mới.',
  '12': 'Thẻ hoặc tài khoản đang bị khóa.',
  '13': 'Nhập sai mật khẩu xác thực giao dịch (OTP).',
  '24': 'Bạn đã hủy giao dịch thanh toán trên cổng VNPay. Đơn hàng vẫn đang chờ thanh toán.',
  '51': 'Tài khoản không đủ số dư để thực hiện giao dịch.',
  '65': 'Tài khoản đã vượt hạn mức giao dịch trong ngày.',
  '75': 'Ngân hàng thanh toán đang bảo trì. Vui lòng thử lại sau.',
  '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
};

/**
 * Classifies backend GET /api/payments/vnpay/return response ({ RspCode, Message })
 * into a UI-safe status without ever marking the order PAID client-side.
 */
export function classifyVnpayReturnResponse(
  response?: { RspCode?: string; Message?: string } | null
): VnpayReturnClassification {
  const rspCode = (response?.RspCode || '99').trim();
  const rawMessageLower = (response?.Message || '').trim().toLowerCase();

  if (rspCode === '00') {
    return {
      kind: 'verified_signature',
      rspCode: '00',
      title: 'Đã xác nhận từ VNPay — Đang chờ hệ thống ghi nhận IPN',
      message:
        'Chữ ký phản hồi từ VNPay hợp lệ. Trạng thái đơn hàng sẽ tự động chuyển sang Đã thanh toán ngay sau khi máy chủ nhận xác nhận IPN.',
    };
  }

  if (rspCode === '97') {
    return {
      kind: 'invalid_signature',
      rspCode: '97',
      title: 'Chữ ký VNPay không hợp lệ',
      message:
        'Không thể xác minh tính toàn vẹn của phản hồi thanh toán từ VNPay. Vui lòng kiểm tra trạng thái đơn hàng trước khi thử lại.',
    };
  }

  if (rspCode === '99' && rawMessageLower.includes('not configured')) {
    return {
      kind: 'not_configured',
      rspCode: '99',
      title: 'Cổng thanh toán VNPay chưa được cấu hình',
      message:
        'Máy chủ chưa bật cấu hình VNPay. Vui lòng quay lại đơn hàng và chọn thanh toán COD.',
    };
  }

  return {
    kind: 'failed',
    rspCode,
    title: 'Giao dịch VNPay không thành công',
    message:
      VNPAY_FAILURE_MESSAGES[rspCode] ??
      `Giao dịch VNPay chưa hoàn tất (mã phản hồi ${rspCode}). Bạn có thể quay lại đơn hàng để thanh toán lại.`,
  };
}
