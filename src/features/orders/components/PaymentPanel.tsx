import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  RotateCcw,
} from 'lucide-react-native';
import type { Order } from '../../../api/order.api';
import type { Payment, PaymentMethod } from '../../../api/payment.api';
import { Skeleton, StatusBadge } from '../../../components';
import { formatVnd } from '../../../lib/money';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { hasPendingVnpayUrl } from '../../payments/utils/vnpayHelper';
import { formatShortPaymentCode, isVnpayEnabled } from '../utils/orderHelper';

export interface PaymentPanelProps {
  order: Order;
  payment: Payment | null | undefined;
  isPaymentLoading: boolean;
  isPaymentError: boolean;
  paymentErrorMessage?: string;
  onRetryPaymentQuery: () => void;
  isBuyer: boolean;
  selectedMethod: PaymentMethod;
  onSelectMethod: (method: PaymentMethod) => void;
  onResumeVnpay?: (paymentUrl: string) => void;
}

export function PaymentPanel({
  order,
  payment,
  isPaymentLoading,
  isPaymentError,
  paymentErrorMessage,
  onRetryPaymentQuery,
  isBuyer,
  selectedMethod,
  onSelectMethod,
  onResumeVnpay,
}: PaymentPanelProps) {
  const vnpayEnabled = isVnpayEnabled();
  const isPendingVnpay = hasPendingVnpayUrl(payment);
  const canInitiateMethod =
    isBuyer &&
    order.status === 'PENDING_PAYMENT' &&
    (!payment || payment.status === 'FAILED' || payment.status === 'EXPIRED');

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Phương thức &amp; trạng thái thanh toán</Text>

      {isPaymentLoading && payment === undefined ? (
        <View style={styles.skeletonGroup}>
          <Skeleton height={56} borderRadius={radius.md} />
          <Skeleton height={56} borderRadius={radius.md} />
        </View>
      ) : isPaymentError && payment === undefined ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {paymentErrorMessage || 'Không thể tải thông tin thanh toán.'}
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={onRetryPaymentQuery}
            activeOpacity={0.85}
          >
            <RotateCcw size={14} color={colors.ink} strokeWidth={1.5} />
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Existing Payment Attempt Details */}
      {payment ? (
        <View style={styles.paymentRecordBox}>
          <View style={styles.recordHeader}>
            <Text style={styles.recordCode}>{formatShortPaymentCode(payment.id)}</Text>
            <StatusBadge domain="payment" value={payment.status} />
          </View>

          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Số tiền thanh toán</Text>
            <Text style={styles.recordAmount}>{formatVnd(payment.amount)}</Text>
          </View>

          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Mã tham chiếu</Text>
            <Text style={styles.recordId} numberOfLines={1} selectable>
              {payment.id}
            </Text>
          </View>

          {payment.status === 'PENDING' ? (
            isPendingVnpay ? (
              <View style={styles.pendingVnpayWrap}>
                <View style={styles.noticeAmber}>
                  <Clock size={16} color={colors.amber} strokeWidth={1.5} />
                  <Text style={styles.noticeAmberText}>
                    Yêu cầu thanh toán VNPay đang chờ hoàn tất. Nếu bạn vừa thanh toán xong, hệ thống sẽ tự động cập nhật sau khi nhận IPN.
                  </Text>
                </View>

                {isBuyer && onResumeVnpay && payment.paymentUrl ? (
                  <TouchableOpacity
                    style={styles.resumeVnpayBtn}
                    onPress={() => onResumeVnpay(payment.paymentUrl as string)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <CreditCard size={16} color={colors.white} strokeWidth={1.5} />
                    <Text style={styles.resumeVnpayBtnText}>Tiếp tục thanh toán VNPay</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <View style={styles.noticeAmber}>
                <Clock size={16} color={colors.amber} strokeWidth={1.5} />
                <Text style={styles.noticeAmberText}>
                  Yêu cầu thanh toán COD đang chờ quản trị viên xác nhận thu tiền (hạn 7 ngày).
                  Kéo xuống để cập nhật trạng thái mới nhất.
                </Text>
              </View>
            )
          ) : payment.status === 'SUCCESS' ? (
            <View style={styles.noticeEmerald}>
              <CheckCircle2 size={16} color={colors.emerald} strokeWidth={1.5} />
              <Text style={styles.noticeEmeraldText}>
                Thanh toán cho đơn hàng này đã được xác nhận thành công.
              </Text>
            </View>
          ) : (
            <View style={styles.noticeError}>
              <AlertTriangle size={16} color={colors.vermilion} strokeWidth={1.5} />
              <Text style={styles.noticeErrorText}>
                {payment.status === 'EXPIRED'
                  ? 'Yêu cầu thanh toán trước đó đã hết hạn.'
                  : 'Thanh toán trước đó thất bại. Bạn có thể tạo lại yêu cầu mới.'}
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {/* Payment Method Selector (for Buyer when order is PENDING_PAYMENT and no active/paid payment exists) */}
      {canInitiateMethod ? (
        <View style={styles.methodList}>
          <TouchableOpacity
            style={[
              styles.methodCard,
              selectedMethod === 'COD' && styles.methodCardSelected,
            ]}
            onPress={() => onSelectMethod('COD')}
            activeOpacity={0.85}
            accessibilityRole="radio"
            accessibilityState={{ selected: selectedMethod === 'COD' }}
          >
            <View
              style={[
                styles.radioOuter,
                selectedMethod === 'COD' && styles.radioOuterSelected,
              ]}
            >
              {selectedMethod === 'COD' ? <View style={styles.radioInner} /> : null}
            </View>
            <Banknote size={20} color={colors.ink} strokeWidth={1.5} />
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>Thanh toán khi nhận hàng (COD)</Text>
              <Text style={styles.methodSubtitle}>
                Thanh toán đủ {formatVnd(order.totalAmount)} tiền mặt khi nhận hàng
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.methodCard,
              !vnpayEnabled && styles.methodCardDisabled,
              vnpayEnabled && selectedMethod === 'VNPAY' && styles.methodCardSelected,
            ]}
            onPress={() => {
              if (vnpayEnabled) {
                onSelectMethod('VNPAY');
              }
            }}
            disabled={!vnpayEnabled}
            activeOpacity={0.85}
            accessibilityRole="radio"
            accessibilityState={{
              disabled: !vnpayEnabled,
              selected: vnpayEnabled && selectedMethod === 'VNPAY',
            }}
          >
            <View
              style={[
                styles.radioOuter,
                vnpayEnabled && selectedMethod === 'VNPAY' && styles.radioOuterSelected,
              ]}
            >
              {vnpayEnabled && selectedMethod === 'VNPAY' ? (
                <View style={styles.radioInner} />
              ) : null}
            </View>
            <CreditCard
              size={20}
              color={vnpayEnabled ? colors.ink : colors.muted}
              strokeWidth={1.5}
            />
            <View style={styles.methodInfo}>
              <Text
                style={[
                  styles.methodTitle,
                  !vnpayEnabled && styles.methodTitleDisabled,
                ]}
              >
                VNPay
              </Text>
              <Text style={styles.methodSubtitle}>
                {vnpayEnabled
                  ? 'Thanh toán trực tuyến qua cổng VNPay'
                  : 'Chưa hỗ trợ (sắp ra mắt)'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : !payment && !isPaymentLoading && !isPaymentError ? (
        <View style={styles.sellerWaitBox}>
          <Clock size={16} color={colors.muted} strokeWidth={1.5} />
          <Text style={styles.sellerWaitText}>
            {order.status === 'PENDING_PAYMENT'
              ? 'Người mua chưa tạo yêu cầu thanh toán cho đơn hàng này.'
              : 'Không có thông tin thanh toán bổ sung.'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 14,
    color: colors.ink,
  },
  skeletonGroup: {
    gap: spacing.sm,
  },
  errorBox: {
    backgroundColor: colors.vermilionSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  errorText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.vermilion,
  },
  retryBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  retryBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.ink,
  },
  paymentRecordBox: {
    backgroundColor: colors.canvas,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordCode: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 13,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  recordLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  recordAmount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  recordId: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fontFamily.monoMedium,
    fontSize: 11,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  noticeAmber: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  noticeAmberText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.amber,
  },
  pendingVnpayWrap: {
    gap: spacing.sm,
  },
  resumeVnpayBtn: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.vermilion,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  resumeVnpayBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.white,
  },
  noticeEmerald: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  noticeEmeraldText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.emerald,
  },
  noticeError: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.vermilionSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  noticeErrorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.vermilion,
  },
  methodList: {
    gap: spacing.sm,
  },
  methodCard: {
    minHeight: 56,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  methodCardSelected: {
    borderColor: colors.ink,
  },
  methodCardDisabled: {
    backgroundColor: colors.stone,
    opacity: 0.65,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.vermilion,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: radius.full,
    backgroundColor: colors.vermilion,
  },
  methodInfo: {
    flex: 1,
    gap: 2,
  },
  methodTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  methodTitleDisabled: {
    color: colors.muted,
  },
  methodSubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  sellerWaitBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.stone,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  sellerWaitText: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
});

export default PaymentPanel;

