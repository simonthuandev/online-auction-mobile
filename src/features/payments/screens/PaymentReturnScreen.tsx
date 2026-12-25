import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react-native';
import type { AppApiError } from '../../../api/client';
import { getOrderById, type Order } from '../../../api/order.api';
import { verifyVnpayReturn, type VnpayReturnResponse } from '../../../api/payment.api';
import { ErrorBoundary, ErrorState, StatusBadge } from '../../../components';
import { formatVnd } from '../../../lib/money';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { orderKeys } from '../../orders/hooks/useOrders';
import { formatShortOrderCode } from '../../orders/utils/orderHelper';
import {
  classifyVnpayReturnResponse,
  extractOrderIdFromVnpayParams,
  extractVnpayParams,
  isOrderSettledStatus,
} from '../utils/vnpayHelper';

const MAX_RETURN_ORDER_POLLS = 10;
const RETURN_POLL_INTERVAL_MS = 3000;

function PaymentReturnScreenContent() {
  const route = useRoute<RouteProp<RootStackParamList, 'PaymentReturn'>>();
  const navigation = useNavigation<AppNavigationProp>();
  const queryClient = useQueryClient();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const successHapticFiredRef = useRef(false);

  const params = route.params;
  const vnpParams = useMemo(() => extractVnpayParams(params?.vnpQuery), [params?.vnpQuery]);
  const vnpQueryKey = useMemo(
    () => JSON.stringify(Object.entries(vnpParams).sort()),
    [vnpParams]
  );
  const hasVnpQuery = Object.keys(vnpParams).length > 0;

  const orderId =
    params?.orderId?.trim() || extractOrderIdFromVnpayParams(vnpParams);
  const callbackStatus = (params?.status ?? '').toUpperCase();
  const rawResponseCode =
    vnpParams.vnp_ResponseCode ?? params?.vnp_ResponseCode;

  const verifyQuery = useQuery<VnpayReturnResponse, AppApiError>({
    queryKey: ['payments', 'vnpay', 'return', vnpQueryKey],
    queryFn: () => verifyVnpayReturn(vnpParams),
    enabled: hasVnpQuery,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const classified = useMemo(
    () => (verifyQuery.data ? classifyVnpayReturnResponse(verifyQuery.data) : null),
    [verifyQuery.data]
  );
  const isSignatureVerified = classified?.kind === 'verified_signature';

  const orderQuery = useQuery<Order, AppApiError>({
    queryKey: orderKeys.detail(orderId ?? ''),
    queryFn: () => getOrderById(orderId as string),
    enabled:
      isAuthenticated &&
      Boolean(orderId) &&
      (!hasVnpQuery || isSignatureVerified),
    retry: (failureCount, error) =>
      error?.status !== 404 && error?.status !== 403 && failureCount < 2,
    staleTime: 0,
    refetchInterval: (query) => {
      if (!isSignatureVerified) return false;
      const status = query.state.data?.status;
      if (isOrderSettledStatus(status) || status === 'CANCELLED') {
        return false;
      }
      const pollCount = Math.max(0, query.state.dataUpdateCount - 1);
      return pollCount < MAX_RETURN_ORDER_POLLS ? RETURN_POLL_INTERVAL_MS : false;
    },
  });

  const verifiedOrder = orderQuery.data;
  const isOrderPaid = isOrderSettledStatus(verifiedOrder?.status);

  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    if (orderId) {
      void queryClient.invalidateQueries({ queryKey: orderKeys.payment(orderId) });
    }
  }, [orderId, queryClient]);

  useEffect(() => {
    if (!isOrderPaid) return;

    if (!successHapticFiredRef.current) {
      successHapticFiredRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    }

    if (orderId) {
      void queryClient.invalidateQueries({ queryKey: orderKeys.payment(orderId) });
    }
    void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
  }, [isOrderPaid, orderId, queryClient]);

  const handleManualCheck = useCallback(() => {
    if (!orderId) return;
    void orderQuery.refetch();
    void queryClient.invalidateQueries({ queryKey: orderKeys.payment(orderId) });
    void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
  }, [orderId, orderQuery, queryClient]);

  const renderNavigationButtons = (primaryOrderLabel = 'Xem chi tiết đơn hàng') => (
    <View style={styles.actions}>
      {orderId ? (
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.replace('OrderDetail', { orderId })}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>{primaryOrderLabel}</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={orderId ? styles.secondaryButton : styles.primaryButton}
        onPress={() => navigation.navigate('MainTabs', { screen: 'Orders' })}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <Text style={orderId ? styles.secondaryButtonText : styles.primaryButtonText}>
          Danh sách đơn hàng
        </Text>
      </TouchableOpacity>
    </View>
  );

  // 1. Verifying VNPay signature via backend GET /api/payments/vnpay/return
  if (hasVnpQuery && verifyQuery.isLoading) {
    return (
      <View style={styles.centerContainer}>
        <View style={styles.card}>
          <View style={[styles.iconBox, styles.iconBoxNeutral]}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
          <Text style={styles.title}>Đang xác minh chữ ký VNPay...</Text>
          <Text style={styles.subtitle}>
            Hệ thống đang gửi tham số giao dịch tới máy chủ để kiểm tra tính toàn vẹn chữ ký từ cổng VNPay.
          </Text>
          {orderId ? (
            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Mã đơn hàng</Text>
                <Text style={styles.infoMono}>{formatShortOrderCode(orderId)}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  // 2. Network / server error while calling GET /api/payments/vnpay/return
  if (hasVnpQuery && (verifyQuery.isError || !classified)) {
    return (
      <View style={styles.centerContainer}>
        <View style={styles.errorWrap}>
          <ErrorState
            title="Không thể xác minh kết quả VNPay"
            message={verifyQuery.error?.message}
            onRetry={() => {
              void verifyQuery.refetch();
            }}
          />
          {renderNavigationButtons('Kiểm tra đơn hàng')}
        </View>
      </View>
    );
  }

  // 3. Invalid signature (97), VNPay not configured (99), or failed/cancelled transaction
  if (hasVnpQuery && classified && classified.kind !== 'verified_signature') {
    const isSecurityOrConfigAlert =
      classified.kind === 'invalid_signature' || classified.kind === 'not_configured';

    return (
      <ScrollView contentContainerStyle={styles.scrollCenter}>
        <View style={styles.card}>
          <View style={[styles.iconBox, styles.iconBoxError]}>
            {isSecurityOrConfigAlert ? (
              <ShieldAlert size={28} color={colors.dangerStrong} strokeWidth={1.7} />
            ) : (
              <XCircle size={28} color={colors.dangerStrong} strokeWidth={1.7} />
            )}
          </View>

          <View style={styles.codePillError}>
            <Text style={styles.codePillErrorText}>Mã VNPay: {classified.rspCode}</Text>
          </View>

          <Text style={styles.title}>{classified.title}</Text>
          <Text style={styles.subtitle}>{classified.message}</Text>

          {orderId ? (
            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Mã đơn hàng</Text>
                <Text style={styles.infoMono}>{formatShortOrderCode(orderId)}</Text>
              </View>
            </View>
          ) : null}

          {renderNavigationButtons(
            classified.kind === 'failed'
              ? 'Quay lại đơn hàng để thanh toán lại'
              : 'Quay lại đơn hàng'
          )}
        </View>
      </ScrollView>
    );
  }

  // 4. Authoritative order status settled (PAID / COMPLETED)
  if (isOrderPaid && verifiedOrder) {
    return (
      <ScrollView contentContainerStyle={styles.scrollCenter}>
        <View style={styles.card}>
          <View style={[styles.iconBox, styles.iconBoxSuccess]}>
            <CheckCircle2 size={28} color={colors.emeraldStrong} strokeWidth={1.7} />
          </View>

          <View style={styles.badgeRow}>
            <StatusBadge domain="order" value={verifiedOrder.status} />
            {isSignatureVerified ? (
              <View style={styles.codePillSuccess}>
                <Text style={styles.codePillSuccessText}>Mã VNPay: 00</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.title}>Thanh toán thành công</Text>
          <Text style={styles.subtitle}>
            Hệ thống đã ghi nhận thanh toán thành công cho đơn hàng của bạn.
          </Text>

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mã đơn hàng</Text>
              <Text style={styles.infoMono}>{formatShortOrderCode(verifiedOrder.id)}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Số tiền đã thanh toán</Text>
              <Text style={styles.infoAmountEmerald}>
                {formatVnd(verifiedOrder.totalAmount)}
              </Text>
            </View>
          </View>

          {renderNavigationButtons('Xem chi tiết đơn hàng')}
        </View>
      </ScrollView>
    );
  }

  // 5. Fallback failure when opened via deep link without vnpQuery
  const isDeepLinkFailed =
    !hasVnpQuery &&
    (callbackStatus === 'FAILED' ||
      (Boolean(rawResponseCode) && rawResponseCode !== '00'));

  if (isDeepLinkFailed) {
    return (
      <ScrollView contentContainerStyle={styles.scrollCenter}>
        <View style={styles.card}>
          <View style={[styles.iconBox, styles.iconBoxError]}>
            <XCircle size={28} color={colors.dangerStrong} strokeWidth={1.7} />
          </View>

          <Text style={styles.title}>Thanh toán chưa hoàn tất</Text>
          <Text style={styles.subtitle}>
            Giao dịch chưa được xác nhận thành công. Vui lòng kiểm tra lại đơn hàng hoặc thử thanh toán lại.
          </Text>

          {orderId ? (
            <View style={styles.infoBox}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Mã đơn hàng</Text>
                <Text style={styles.infoMono}>{formatShortOrderCode(orderId)}</Text>
              </View>
              {rawResponseCode ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Mã VNPay</Text>
                  <Text style={styles.infoMono}>{rawResponseCode}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {renderNavigationButtons('Quay lại đơn hàng')}
        </View>
      </ScrollView>
    );
  }

  // 6. Signature verified (RspCode === '00') awaiting IPN -> Poll Order + Socket PAYMENT_SUCCESS
  return (
    <ScrollView contentContainerStyle={styles.scrollCenter}>
      <View style={styles.card}>
        <View style={[styles.iconBox, styles.iconBoxPending]}>
          <Clock size={28} color={colors.amberStrong} strokeWidth={1.7} />
        </View>

        <View style={styles.badgeRow}>
          {verifiedOrder ? (
            <StatusBadge domain="order" value={verifiedOrder.status} />
          ) : null}
          {isSignatureVerified ? (
            <View style={styles.codePillSuccess}>
              <Text style={styles.codePillSuccessText}>Chữ ký VNPay hợp lệ (00)</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.title}>
          {isSignatureVerified
            ? 'Đã xác nhận từ VNPay — Đang chờ hệ thống ghi nhận IPN'
            : 'Đang chờ xác nhận thanh toán'}
        </Text>

        <Text style={styles.subtitle}>
          {isSignatureVerified
            ? 'Chữ ký phản hồi từ VNPay hợp lệ. Trạng thái đơn hàng sẽ tự động chuyển sang Đã thanh toán ngay sau khi máy chủ nhận xác nhận IPN.'
            : 'Hệ thống đang đối chiếu kết quả thanh toán từ máy chủ cho đơn hàng của bạn.'}
        </Text>

        {orderId ? (
          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mã đơn hàng</Text>
              <Text style={styles.infoMono}>{formatShortOrderCode(orderId)}</Text>
            </View>

            {verifiedOrder?.totalAmount ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Số tiền</Text>
                <Text style={styles.infoMono}>{formatVnd(verifiedOrder.totalAmount)}</Text>
              </View>
            ) : null}

            {orderQuery.isFetching ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingText}>Đang đồng bộ trạng thái đơn...</Text>
              </View>
            ) : orderQuery.isError ? (
              <Text style={styles.errorInlineText}>
                {orderQuery.error?.message || 'Không thể kiểm tra trạng thái đơn hàng.'}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {orderId && isAuthenticated ? (
            <TouchableOpacity
              style={styles.checkButton}
              onPress={handleManualCheck}
              disabled={orderQuery.isFetching}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <RefreshCw size={15} color={colors.white} strokeWidth={1.5} />
              <Text style={styles.checkButtonText}>
                {orderQuery.isFetching ? 'Đang kiểm tra...' : 'Kiểm tra lại'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {orderId ? (
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => navigation.replace('OrderDetail', { orderId })}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryButtonText}>Xem chi tiết đơn hàng</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={orderId ? styles.secondaryButton : styles.primaryButton}
            onPress={() => navigation.navigate('MainTabs', { screen: 'Orders' })}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={orderId ? styles.secondaryButtonText : styles.primaryButtonText}>
              Danh sách đơn hàng
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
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
  centerContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  scrollCenter: {
    flexGrow: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  errorWrap: {
    width: '100%',
    gap: spacing.lg,
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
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
  iconBoxNeutral: {
    backgroundColor: colors.surfaceLow,
  },
  iconBoxSuccess: {
    backgroundColor: colors.emeraldSoft,
  },
  iconBoxError: {
    backgroundColor: colors.dangerSoft,
  },
  iconBoxPending: {
    backgroundColor: colors.amberSoft,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  codePillSuccess: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.emeraldSoft,
  },
  codePillSuccessText: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 11,
    color: colors.emeraldStrong,
    fontVariant: ['tabular-nums'],
  },
  codePillError: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
  },
  codePillErrorText: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 11,
    color: colors.dangerStrong,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    lineHeight: 24,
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
  infoAmountEmerald: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    color: colors.emeraldStrong,
    fontVariant: ['tabular-nums'],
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
  errorInlineText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.dangerStrong,
  },
  actions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryButton: {
    minHeight: 48,
    backgroundColor: colors.primary,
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
  checkButton: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  checkButtonText: {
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
