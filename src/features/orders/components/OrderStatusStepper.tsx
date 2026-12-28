import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, CheckCircle2, XCircle } from 'lucide-react-native';
import type { OrderStatus } from '../../../api/order.api';
import { formatLocalTime } from '../../../lib/time';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';

const STEPS = [
  { key: 'CREATED', label: 'Tạo đơn' },
  { key: 'PAYMENT', label: 'Thanh toán' },
  { key: 'DELIVERY', label: 'Chờ giao hàng' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
] as const;

export interface OrderStatusStepperProps {
  status: OrderStatus;
  hasPendingCod?: boolean;
  hasDeposit?: boolean;
  cancellationReason?: string | null;
  deliveredAt?: string | null;
  completedAt?: string | null;
  deliveryNote?: string | null;
}

/**
 * 4-step order & delivery lifecycle stepper (v0.3):
 * 1. Tạo đơn -> 2. Thanh toán -> 3. Chờ giao hàng -> 4. Hoàn tất.
 */
export function OrderStatusStepper({
  status,
  hasPendingCod = false,
  hasDeposit = false,
  cancellationReason,
  deliveredAt,
  completedAt,
  deliveryNote,
}: OrderStatusStepperProps) {
  if (status === 'CANCELLED') {
    return (
      <View style={styles.cancelledBanner}>
        <XCircle size={18} color={colors.dangerStrong} strokeWidth={1.8} />
        <View style={styles.cancelledTextCol}>
          <Text style={styles.cancelledTitle}>Đơn hàng đã bị hủy</Text>
          <Text style={styles.cancelledSubtitle}>
            {cancellationReason?.trim() || 'Đơn hàng này không còn hiệu lực thanh toán.'}
          </Text>
          {hasDeposit ? (
            <Text style={styles.cancelledDepositNote}>
              Tiền cọc đã bị tịch thu do quá hạn thanh toán.
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  const activeIndex =
    status === 'COMPLETED'
      ? 4
      : status === 'PAID' || (status === 'PENDING_PAYMENT' && hasPendingCod)
        ? 2
        : 1;

  const settledTime = completedAt ?? deliveredAt;

  return (
    <View>
      <View style={styles.row}>
      {STEPS.map((step, index) => {
        const isDone = index < activeIndex;
        const isCurrent = index === activeIndex;
        const showLeftLine = index > 0;
        const showRightLine = index < STEPS.length - 1;
        const leftLineActive = index <= activeIndex;
        const rightLineActive = index + 1 <= activeIndex;

        return (
          <View key={step.key} style={styles.stepCell}>
            {showLeftLine ? (
              <View
                style={[
                  styles.connector,
                  styles.connectorLeft,
                  leftLineActive ? styles.connectorActive : styles.connectorIdle,
                ]}
              />
            ) : null}

            {showRightLine ? (
              <View
                style={[
                  styles.connector,
                  styles.connectorRight,
                  rightLineActive ? styles.connectorActive : styles.connectorIdle,
                ]}
              />
            ) : null}

            <View
              style={[
                styles.circle,
                isDone
                  ? styles.circleDone
                  : isCurrent
                    ? styles.circleCurrent
                    : styles.circleIdle,
              ]}
            >
              {isDone ? (
                <Check size={14} color={colors.white} strokeWidth={2.4} />
              ) : (
                <Text
                  style={[
                    styles.circleNumber,
                    isCurrent ? styles.circleNumberCurrent : styles.circleNumberIdle,
                  ]}
                >
                  {index + 1}
                </Text>
              )}
            </View>

            <Text
              style={[
                styles.stepLabel,
                isCurrent
                  ? styles.stepLabelCurrent
                  : isDone
                    ? styles.stepLabelDone
                    : styles.stepLabelIdle,
              ]}
              numberOfLines={2}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
      </View>

      {status === 'COMPLETED' ? (
        <View style={styles.completedBanner}>
          <CheckCircle2 size={16} color={colors.emeraldStrong} strokeWidth={1.8} />
          <View style={styles.cancelledTextCol}>
            <Text style={styles.completedTitle}>
              Đã giao hàng &amp; hoàn tất
              {settledTime ? ` • ${formatLocalTime(settledTime)}` : ''}
            </Text>
            {deliveryNote?.trim() ? (
              <Text style={styles.completedNote}>{deliveryNote.trim()}</Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  stepCell: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
    paddingHorizontal: 4,
  },
  connector: {
    position: 'absolute',
    top: 15,
    width: '50%',
    height: 2,
  },
  connectorLeft: {
    left: 0,
  },
  connectorRight: {
    right: 0,
  },
  connectorActive: {
    backgroundColor: colors.emerald,
  },
  connectorIdle: {
    backgroundColor: colors.hairline,
  },
  circle: {
    zIndex: 1,
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  circleDone: {
    backgroundColor: colors.emeraldStrong,
    borderColor: colors.emeraldStrong,
  },
  circleCurrent: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primary,
  },
  circleIdle: {
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
  },
  circleNumber: {
    fontFamily: fontFamily.monoBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  circleNumberCurrent: {
    color: colors.primary,
  },
  circleNumberIdle: {
    color: colors.muted,
  },
  stepLabel: {
    marginTop: spacing.sm,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  stepLabelCurrent: {
    fontFamily: fontFamily.sansBold,
    color: colors.primary,
  },
  stepLabelDone: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.ink,
  },
  stepLabelIdle: {
    fontFamily: fontFamily.sansRegular,
    color: colors.muted,
  },
  cancelledBanner: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  cancelledTextCol: {
    flex: 1,
    gap: 2,
  },
  cancelledTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.dangerStrong,
  },
  cancelledSubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  cancelledDepositNote: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.dangerStrong,
    marginTop: 2,
  },
  completedBanner: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  completedTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.emeraldStrong,
  },
  completedNote: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.ink,
  },
});

export default OrderStatusStepper;
