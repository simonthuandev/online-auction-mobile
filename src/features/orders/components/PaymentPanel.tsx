import React, { useState } from 'react';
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
import type { Payment, PaymentMethod, SavedCard } from '../../../api/payment.api';
import { Skeleton, StatusBadge } from '../../../components';
import { formatVnd } from '../../../lib/money';
import { formatLocalTime } from '../../../lib/time';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { AddCardModal } from '../../payments/components/AddCardModal';
import { SavedCardPicker } from '../../payments/components/SavedCardPicker';
import {
  isPaymentExpired,
  isSafeHttpUrl,
  resolvePaymentMethod,
} from '../../payments/utils/vnpayHelper';
import {
  formatShortPaymentCode,
  getOrderPayableAmount,
  isVnpayEnabled,
} from '../utils/orderHelper';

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
  cards?: SavedCard[];
  selectedCardId?: string | null;
  onSelectCard?: (cardId: string) => void;
  isCardsLoading?: boolean;
  isCardsError?: boolean;
  onRetryCards?: () => void;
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
  cards = [],
  selectedCardId = null,
  onSelectCard,
  isCardsLoading = false,
  isCardsError = false,
  onRetryCards,
  onResumeVnpay,
}: PaymentPanelProps) {
  const [isAddCardOpen, setIsAddCardOpen] = useState(false);
  const payableAmount = getOrderPayableAmount(order);
  const vnpayEnabled = isVnpayEnabled();
  const resolvedMethod = resolvePaymentMethod(payment);
  const expired = isPaymentExpired(payment);
  const effectiveStatus =
    expired && payment?.status === 'PENDING' ? 'EXPIRED' : payment?.status;
  const canResumeVnpay =
    effectiveStatus === 'PENDING' &&
    resolvedMethod === 'VNPAY' &&
    isSafeHttpUrl(payment?.paymentUrl);

  const canInitiateMethod =
    isBuyer &&
    order.status === 'PENDING_PAYMENT' &&
    (!payment || effectiveStatus === 'FAILED' || effectiveStatus === 'EXPIRED');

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
            <RotateCcw size={14} color={colors.ink} strokeWidth={1.7} />
            <Text style={styles.retryBtnText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Existing Payment Attempt Details */}
      {payment ? (
        <View style={styles.paymentRecordBox}>
          <View style={styles.recordHeader}>
            <Text style={styles.recordCode}>{formatShortPaymentCode(payment.id)}</Text>
            <View style={styles.recordBadges}>
              {resolvedMethod ? (
                <StatusBadge domain="paymentMethod" value={resolvedMethod} />
              ) : null}
              <StatusBadge domain="payment" value={effectiveStatus} />
            </View>
          </View>

          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Số tiền thanh toán</Text>
            <Text style={styles.recordAmount}>{formatVnd(payment.amount)}</Text>
          </View>

          {payment.expiresAt ? (
            <View style={styles.recordRow}>
              <Text style={styles.recordLabel}>Hạn thanh toán</Text>
              <Text style={styles.recordMeta}>{formatLocalTime(payment.expiresAt)}</Text>
            </View>
          ) : null}

          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Mã tham chiếu</Text>
            <Text style={styles.recordId} numberOfLines={1} selectable>
              {payment.id}
            </Text>
          </View>

          {effectiveStatus === 'PENDING' ? (
            resolvedMethod === 'VNPAY' ? (
              <View style={styles.pendingVnpayWrap}>
                <View style={styles.noticeAmber}>
                  <Clock size={16} color={colors.amberStrong} strokeWidth={1.8} />
                  <Text style={styles.noticeAmberText}>
                    Yêu cầu thanh toán VNPay đang chờ hoàn tất. Nếu bạn vừa thanh toán xong,
                    hệ thống sẽ tự động cập nhật sau khi nhận IPN.
                  </Text>
                </View>

                {isBuyer && onResumeVnpay && canResumeVnpay && payment.paymentUrl ? (
                  <TouchableOpacity
                    style={styles.resumeVnpayBtn}
                    onPress={() => onResumeVnpay(payment.paymentUrl as string)}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <CreditCard size={16} color={colors.white} strokeWidth={1.8} />
                    <Text style={styles.resumeVnpayBtnText}>Tiếp tục thanh toán VNPay</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <View style={styles.noticeAmber}>
                <Clock size={16} color={colors.amberStrong} strokeWidth={1.8} />
                <Text style={styles.noticeAmberText}>
                  Yêu cầu thanh toán COD ({formatVnd(payableAmount)}) đang chờ giao hàng và thu
                  hộ tiền mặt (hạn 7 ngày). Kéo xuống để cập nhật trạng thái mới nhất.
                </Text>
              </View>
            )
          ) : effectiveStatus === 'SUCCESS' ? (
            <View style={styles.noticeEmerald}>
              <CheckCircle2 size={16} color={colors.emeraldStrong} strokeWidth={1.8} />
              <Text style={styles.noticeEmeraldText}>
                Thanh toán cho đơn hàng này đã được xác nhận thành công.
              </Text>
            </View>
          ) : (
            <View style={styles.noticeError}>
              <AlertTriangle size={16} color={colors.dangerStrong} strokeWidth={1.8} />
              <Text style={styles.noticeErrorText}>
                {effectiveStatus === 'EXPIRED'
                  ? 'Giao dịch thanh toán trước đó đã hết hạn. Bạn có thể chọn phương thức bên dưới để thanh toán lại.'
                  : 'Giao dịch thanh toán trước đó thất bại. Bạn có thể tạo lại yêu cầu mới bên dưới.'}
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {/* Payment Method Selector */}
      {canInitiateMethod ? (
        <View style={styles.methodList}>
          <TouchableOpacity
            style={[
              styles.methodCard,
              selectedMethod === 'CARD' && styles.methodCardSelected,
            ]}
            onPress={() => onSelectMethod('CARD')}
            activeOpacity={0.85}
            accessibilityRole="radio"
            accessibilityState={{ selected: selectedMethod === 'CARD' }}
          >
            <View
              style={[
                styles.radioOuter,
                selectedMethod === 'CARD' && styles.radioOuterSelected,
              ]}
            >
              {selectedMethod === 'CARD' ? <View style={styles.radioInner} /> : null}
            </View>
            <CreditCard
              size={20}
              color={selectedMethod === 'CARD' ? colors.primary : colors.ink}
              strokeWidth={1.7}
            />
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>Thẻ đã lưu (CARD)</Text>
              <Text style={styles.methodSubtitle}>
                Thanh toán ngay {formatVnd(payableAmount)} bằng thẻ đã lưu
              </Text>
            </View>
          </TouchableOpacity>

          {selectedMethod === 'CARD' ? (
            <View style={styles.cardPickerWrap}>
              <SavedCardPicker
                cards={cards}
                selectedCardId={selectedCardId}
                onSelect={(id) => onSelectCard?.(id)}
                onAddCard={() => setIsAddCardOpen(true)}
                isLoading={isCardsLoading}
                isError={isCardsError}
                onRetry={onRetryCards}
              />
            </View>
          ) : null}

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
            <Banknote
              size={20}
              color={selectedMethod === 'COD' ? colors.primary : colors.ink}
              strokeWidth={1.7}
            />
            <View style={styles.methodInfo}>
              <Text style={styles.methodTitle}>Thanh toán khi nhận hàng (COD)</Text>
              <Text style={styles.methodSubtitle}>
                Thanh toán {formatVnd(payableAmount)} tiền mặt khi nhận hàng (hạn 7 ngày)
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
              color={
                !vnpayEnabled
                  ? colors.muted
                  : selectedMethod === 'VNPAY'
                    ? colors.primary
                    : colors.ink
              }
              strokeWidth={1.7}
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
          <Clock size={16} color={colors.muted} strokeWidth={1.7} />
          <Text style={styles.sellerWaitText}>
            {order.status === 'PENDING_PAYMENT'
              ? 'Người mua chưa tạo yêu cầu thanh toán cho đơn hàng này.'
              : 'Không có thông tin thanh toán bổ sung.'}
          </Text>
        </View>
      ) : null}

      <AddCardModal
        visible={isAddCardOpen}
        onClose={() => setIsAddCardOpen(false)}
        onAdded={(card) => {
          onSelectCard?.(card.id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.ink,
  },
  skeletonGroup: {
    gap: spacing.sm,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  errorText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  retryBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.outline,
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
    backgroundColor: colors.surfaceLow,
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
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  recordBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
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
    fontSize: 13,
    color: colors.muted,
  },
  recordAmount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 15,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  recordMeta: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  recordId: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fontFamily.monoMedium,
    fontSize: 11,
    color: colors.subtle,
    fontVariant: ['tabular-nums'],
  },
  noticeAmber: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.amberSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.amberBorder,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  noticeAmberText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.amberStrong,
  },
  pendingVnpayWrap: {
    gap: spacing.sm,
  },
  resumeVnpayBtn: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  resumeVnpayBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
  noticeEmerald: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  noticeEmeraldText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.emeraldStrong,
  },
  noticeError: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.sm + 2,
  },
  noticeErrorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.dangerStrong,
  },
  methodList: {
    gap: spacing.sm,
  },
  methodCard: {
    minHeight: 58,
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
    borderColor: colors.primary,
    backgroundColor: colors.surfaceLow,
  },
  methodCardDisabled: {
    backgroundColor: colors.surfaceContainer,
    opacity: 0.7,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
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
    lineHeight: 17,
    color: colors.muted,
  },
  sellerWaitBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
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
  cardPickerWrap: {
    paddingLeft: spacing.sm,
  },
});

export default PaymentPanel;
