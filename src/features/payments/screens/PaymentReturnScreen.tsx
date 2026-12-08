import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, XCircle } from 'lucide-react-native';
import { ErrorBoundary, StatusBadge } from '../../../components';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { orderKeys, useOrderDetailQuery } from '../../orders/hooks/useOrders';
import { formatShortOrderCode } from '../../orders/utils/orderHelper';

function PaymentReturnScreenContent() {
  const route = useRoute<RouteProp<RootStackParamList, 'PaymentReturn'>>();
  const navigation = useNavigation<AppNavigationProp>();
  const queryClient = useQueryClient();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const params = route.params;
  const orderId = params?.orderId;
  const callbackStatus = (params?.status ?? '').toUpperCase();
  const vnpResponseCode = params?.vnp_ResponseCode;

  // Never trust deep-link query params directly; sync authoritative order state from REST
  useEffect(() => {
    if (orderId) {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.payment(orderId) });
    }
    void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
  }, [orderId, queryClient]);

  const orderQuery = useOrderDetailQuery(orderId, isAuthenticated && Boolean(orderId));
  const verifiedOrder = orderQuery.data;

  const isSuccess =
    verifiedOrder?.status === 'PAID' ||
    verifiedOrder?.status === 'COMPLETED' ||
    (!verifiedOrder && (callbackStatus === 'SUCCESS' || vnpResponseCode === '00'));

  const isFailed =
    callbackStatus === 'FAILED' ||
    (Boolean(vnpResponseCode) && vnpResponseCode !== '00');

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View
          style={[
            styles.iconBox,
            isSuccess
              ? styles.iconBoxSuccess
              : isFailed
                ? styles.iconBoxError
                : styles.iconBoxPending,
          ]}
        >
          {isSuccess ? (
            <CheckCircle2 size={28} color={colors.emerald} strokeWidth={1.5} />
          ) : isFailed ? (
            <XCircle size={28} color={colors.vermilion} strokeWidth={1.5} />
          ) : (
            <Clock size={28} color={colors.amber} strokeWidth={1.5} />
          )}
        </View>

        <Text style={styles.title}>
          {isSuccess
            ? 'Thanh toán thành công'
            : isFailed
              ? 'Thanh toán chưa hoàn tất'
              : 'Đang xác nhận thanh toán'}
        </Text>

        <Text style={styles.subtitle}>
          Hệ thống đang đối chiếu kết quả thanh toán từ máy chủ cho đơn hàng của bạn.
        </Text>

        {orderId ? (
          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mã đơn hàng</Text>
              <Text style={styles.infoMono}>{formatShortOrderCode(orderId)}</Text>
            </View>

            {orderQuery.isLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={colors.vermilion} />
                <Text style={styles.loadingText}>Đang đồng bộ trạng thái đơn...</Text>
              </View>
            ) : verifiedOrder ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Trạng thái đơn</Text>
                <StatusBadge domain="order" value={verifiedOrder.status} />
              </View>
            ) : params?.status ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Phản hồi cổng</Text>
                <Text style={styles.infoMono}>{params.status}</Text>
              </View>
            ) : null}

            {vnpResponseCode ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Mã VNPay</Text>
                <Text style={styles.infoMono}>{vnpResponseCode}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {orderId ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => navigation.replace('OrderDetail', { orderId })}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Xem chi tiết đơn hàng</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={orderId ? styles.secondaryButton : styles.primaryButton}
            onPress={() => navigation.navigate('MainTabs', { screen: 'Orders' })}
            activeOpacity={0.85}
          >
            <Text style={orderId ? styles.secondaryButtonText : styles.primaryButtonText}>
              Danh sách đơn hàng
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export default function PaymentReturnScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Kết quả thanh toán">
      <PaymentReturnScreenContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxSuccess: {
    backgroundColor: colors.emeraldSoft,
  },
  iconBoxError: {
    backgroundColor: colors.vermilionSoft,
  },
  iconBoxPending: {
    backgroundColor: colors.amberSoft,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 19,
    color: colors.ink,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    textAlign: 'center',
  },
  infoBox: {
    width: '100%',
    backgroundColor: colors.canvas,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  infoLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  infoMono: {
    ...typography.mono,
    fontSize: 13,
    color: colors.ink,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  actions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryButton: {
    minHeight: 48,
    backgroundColor: colors.vermilion,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  primaryButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
  secondaryButton: {
    minHeight: layout.minTouchTarget,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  secondaryButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
});
