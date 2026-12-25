import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, XCircle } from 'lucide-react-native';
import type { OrderStatus } from '../../../api/order.api';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';

const STEPS = [
  { key: 'WON', label: 'Thắng phiên' },
  { key: 'PENDING', label: 'Chờ thanh toán' },
  { key: 'SETTLED', label: 'Đã thanh toán & Hoàn tất' },
] as const;

export interface OrderStatusStepperProps {
  status: OrderStatus;
}

/**
 * 3-step MVP order lifecycle stepper aligned with backend reality & Auction Trust theme.
 */
export function OrderStatusStepper({ status }: OrderStatusStepperProps) {
  if (status === 'CANCELLED') {
    return (
      <View style={styles.cancelledBanner}>
        <XCircle size={18} color={colors.dangerStrong} strokeWidth={1.8} />
        <View style={styles.cancelledTextCol}>
          <Text style={styles.cancelledTitle}>Đơn hàng đã bị hủy</Text>
          <Text style={styles.cancelledSubtitle}>
            Đơn hàng này không còn hiệu lực thanh toán.
          </Text>
        </View>
      </View>
    );
  }

  const activeIndex = status === 'PAID' || status === 'COMPLETED' ? 3 : 1;

  return (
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
});

export default OrderStatusStepper;
