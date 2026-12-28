import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { ChevronRight, PackageX, Receipt, RotateCcw } from 'lucide-react-native';
import type { PaymentMethod } from '../../../api/payment.api';
import type { AppApiError } from '../../../api/client';
import {
  AppImage,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  Skeleton,
  StatusBadge,
  showToast,
} from '../../../components';
import { generateIdempotencyKey } from '../../../lib/idempotency';
import { formatVnd, isPositiveVnd } from '../../../lib/money';
import { formatLocalTime } from '../../../lib/time';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatShortAuctionCode } from '../../auctions/utils/auctionHelper';
import { useSavedCardsQuery } from '../../payments/hooks/usePaymentMethods';
import {
  isPaymentExpired,
  isSafeHttpUrl,
  resolvePaymentMethod,
} from '../../payments/utils/vnpayHelper';
import { OrderStatusStepper } from '../components/OrderStatusStepper';
import { PaymentPanel } from '../components/PaymentPanel';
import {
  useCreatePaymentMutation,
  useOrderDetailQuery,
  useOrderPaymentQuery,
} from '../hooks/useOrders';
import {
  formatShortOrderCode,
  getOrderPayableAmount,
  getOrderRoleLabel,
  isOrderBuyer,
} from '../utils/orderHelper';

function OrderDetailSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <View style={styles.card}>
        <View style={styles.topRow}>
          <Skeleton width={110} height={16} />
          <Skeleton width={100} height={22} borderRadius={radius.sm} />
        </View>
        <Skeleton height={64} borderRadius={radius.md} />
      </View>

      <View style={styles.card}>
        <View style={styles.snapshotRow}>
          <Skeleton width={64} height={64} borderRadius={radius.md} />
          <View style={styles.snapshotSkeletonCol}>
            <Skeleton width="85%" height={16} />
            <Skeleton width="55%" height={14} />
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Skeleton width="45%" height={16} />
        <Skeleton width="100%" height={20} />
        <Skeleton width="100%" height={26} />
      </View>
    </View>
  );
}

function OrderDetailScreenContent() {
  const route = useRoute<RouteProp<RootStackParamList, 'OrderDetail'>>();
  const navigation = useNavigation<AppNavigationProp>();
  const orderId = route.params?.orderId;

  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('CARD');
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const pendingKeyRef = useRef<{ orderId: string; method: PaymentMethod; key: string } | null>(
    null
  );

  const orderQuery = useOrderDetailQuery(orderId, isAuthenticated);
  const paymentQuery = useOrderPaymentQuery(orderId, isAuthenticated);
  const cardsQuery = useSavedCardsQuery(isAuthenticated);
  const createPaymentMutation = useCreatePaymentMutation(orderId ?? '');

  const cards = useMemo(() => cardsQuery.data ?? [], [cardsQuery.data]);
  const effectiveCardId = useMemo(() => {
    if (selectedCardId && cards.some((c) => c.id === selectedCardId)) {
      return selectedCardId;
    }
    return (cards.find((c) => c.isDefault) ?? cards[0])?.id ?? null;
  }, [cards, selectedCardId]);

  const order = orderQuery.data;
  const payment = paymentQuery.data;
  const { refetch: refetchOrder } = orderQuery;
  const { refetch: refetchPayment } = paymentQuery;

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated && orderId?.trim()) {
        void refetchOrder();
        void refetchPayment();
      }
    }, [isAuthenticated, orderId, refetchOrder, refetchPayment])
  );

  const handleRefresh = useCallback(() => {
    if (!isAuthenticated) return;
    setIsManualRefreshing(true);
    void Promise.all([refetchOrder(), refetchPayment()]).finally(() => {
      setIsManualRefreshing(false);
    });
  }, [isAuthenticated, refetchOrder, refetchPayment]);

  const handleOpenVnpayWebView = useCallback(
    (paymentUrl: string) => {
      if (!order?.id || !isSafeHttpUrl(paymentUrl)) {
        showToast({
          type: 'error',
          title: 'Không thể mở cổng VNPay',
          message: 'Liên kết thanh toán VNPay không hợp lệ.',
        });
        return;
      }
      navigation.navigate('VnpayWebView', {
        paymentUrl: paymentUrl.trim(),
        orderId: order.id,
      });
    },
    [navigation, order]
  );

  const executeCreatePayment = useCallback(async () => {
    const targetOrderId = order?.id;
    if (!targetOrderId || createPaymentMutation.isPending) {
      return;
    }

    const existingKey =
      pendingKeyRef.current?.orderId === targetOrderId &&
      pendingKeyRef.current?.method === selectedMethod
        ? pendingKeyRef.current.key
        : '';

    const idempotencyKey = existingKey || generateIdempotencyKey();
    pendingKeyRef.current = {
      orderId: targetOrderId,
      method: selectedMethod,
      key: idempotencyKey,
    };

    try {
      const createdPayment = await createPaymentMutation.mutateAsync({
        paymentMethod: selectedMethod,
        idempotencyKey,
        ...(selectedMethod === 'CARD' && effectiveCardId ? { cardId: effectiveCardId } : {}),
      });
      pendingKeyRef.current = null;

      if (selectedMethod === 'VNPAY') {
        if (isSafeHttpUrl(createdPayment?.paymentUrl)) {
          handleOpenVnpayWebView(createdPayment.paymentUrl as string);
        } else {
          showToast({
            type: 'error',
            title: 'Không thể mở VNPay',
            message: 'Không nhận được liên kết thanh toán VNPay hợp lệ.',
          });
        }
      }
    } catch (err) {
      const apiErr = err as AppApiError | undefined;
      if (
        apiErr?.status === 400 ||
        apiErr?.status === 401 ||
        apiErr?.status === 403 ||
        apiErr?.status === 409 ||
        apiErr?.status === 501
      ) {
        pendingKeyRef.current = null;
      }
      if (apiErr?.status === 501 && selectedMethod === 'VNPAY') {
        setSelectedMethod('COD');
      }
    }
  }, [
    createPaymentMutation,
    effectiveCardId,
    handleOpenVnpayWebView,
    order,
    selectedMethod,
  ]);

  const handleRequestPayment = useCallback(() => {
    if (!order) return;

    if (selectedMethod === 'VNPAY') {
      void executeCreatePayment();
      return;
    }

    if (selectedMethod === 'CARD') {
      if (!effectiveCardId) {
        showToast({
          type: 'warning',
          title: 'Chưa chọn thẻ',
          message: 'Vui lòng chọn hoặc thêm thẻ thanh toán trước.',
        });
        return;
      }
      void executeCreatePayment();
      return;
    }

    const payable = getOrderPayableAmount(order);
    Alert.alert(
      'Xác nhận yêu cầu thanh toán COD',
      `Tạo yêu cầu thanh toán COD cho đơn ${formatShortOrderCode(order.id)} với số tiền cần thanh toán ${formatVnd(payable)}?\n\nLưu ý: sau khi tạo sẽ không thể tự hủy, đơn hàng chờ giao và thu tiền mặt trong hạn 7 ngày.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận COD',
          onPress: () => {
            void executeCreatePayment();
          },
        },
      ]
    );
  }, [effectiveCardId, executeCreatePayment, order, selectedMethod]);

  if (!isAuthenticated) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<Receipt size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Đăng nhập để xem đơn hàng"
          description="Vui lòng đăng nhập để xem chi tiết đơn hàng và thực hiện thanh toán."
          actionLabel="Đăng nhập ngay"
          onAction={() => navigation.navigate('Auth', { screen: 'Login' })}
        />
      </View>
    );
  }

  if (
    !orderId?.trim() ||
    orderQuery.error?.status === 404 ||
    orderQuery.error?.status === 403
  ) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<PackageX size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Không tìm thấy đơn hàng"
          description="Đơn hàng không tồn tại hoặc bạn không có quyền truy cập đơn hàng này."
          actionLabel="Quay lại"
          onAction={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('MainTabs', { screen: 'Orders' });
            }
          }}
        />
      </View>
    );
  }

  if (orderQuery.isLoading && !order) {
    return (
      <View style={styles.container}>
        <OrderDetailSkeleton />
      </View>
    );
  }

  if (orderQuery.isError && !order) {
    return (
      <View style={styles.centerContainer}>
        <ErrorState
          title="Không thể tải chi tiết đơn hàng"
          message={orderQuery.error?.message}
          onRetry={handleRefresh}
        />
      </View>
    );
  }

  if (!order) {
    return null;
  }

  const isBuyer = isOrderBuyer(order, user?.id);
  const roleLabel = getOrderRoleLabel(order, user?.id);
  const resolvedMethod = resolvePaymentMethod(payment);
  const paymentExpired = isPaymentExpired(payment);
  const effectivePaymentStatus =
    paymentExpired && payment?.status === 'PENDING' ? 'EXPIRED' : payment?.status;
  const canCreatePayment =
    isBuyer &&
    order.status === 'PENDING_PAYMENT' &&
    (!payment || effectivePaymentStatus === 'FAILED' || effectivePaymentStatus === 'EXPIRED');

  const isPendingPaymentAttempt =
    order.status === 'PENDING_PAYMENT' && effectivePaymentStatus === 'PENDING';
  const isPendingVnpay = isPendingPaymentAttempt && resolvedMethod === 'VNPAY';
  const canResumeVnpay = isPendingVnpay && isSafeHttpUrl(payment?.paymentUrl);
  const createdAtLabel = order.createdAt ? formatLocalTime(order.createdAt) : null;
  const hasDeposit = isPositiveVnd(order.depositAmount ?? '0');
  const payableAmount = getOrderPayableAmount(order);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isManualRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Order Header & 3-Step MVP Stepper */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.topLeft}>
              <Text style={styles.orderCode}>{formatShortOrderCode(order.id)}</Text>
              <View style={[styles.rolePill, isBuyer ? styles.roleBuyer : styles.roleSeller]}>
                <Text
                  style={[
                    styles.roleText,
                    isBuyer ? styles.roleTextBuyer : styles.roleTextSeller,
                  ]}
                >
                  {roleLabel}
                </Text>
              </View>
            </View>
            <StatusBadge domain="order" value={order.status} />
          </View>

          {createdAtLabel ? (
            <Text style={styles.createdAtText}>Ngày tạo: {createdAtLabel}</Text>
          ) : null}

          <OrderStatusStepper
            status={order.status}
            hasPendingCod={isPendingPaymentAttempt && resolvedMethod === 'COD'}
            hasDeposit={hasDeposit}
            cancellationReason={order.cancellationReason}
            deliveredAt={order.deliveredAt}
            completedAt={order.completedAt}
            deliveryNote={order.deliveryNote}
          />
        </View>

        {/* Product Snapshot Card */}
        <View style={styles.card}>
          <View style={styles.snapshotRow}>
            <View style={styles.thumbWrap}>
              <AppImage
                key={order.productThumbnail ?? `ord-detail-${order.id}`}
                uri={order.productThumbnail}
                style={styles.thumb}
                placeholderIconSize={22}
              />
            </View>

            <View style={styles.snapshotInfo}>
              <Text style={styles.productTitle} numberOfLines={2}>
                {order.productTitle ?? 'Sản phẩm đấu giá'}
              </Text>
              <Text style={styles.metaText}>
                Phiên {formatShortAuctionCode(order.auctionId)}
              </Text>
            </View>
          </View>

          <View style={styles.quickLinksRow}>
            <TouchableOpacity
              style={styles.linkButton}
              onPress={() =>
                navigation.navigate('AuctionRoom', { auctionId: order.auctionId })
              }
              activeOpacity={0.8}
            >
              <Text style={styles.linkButtonText}>Xem phiên đấu giá</Text>
              <ChevronRight size={14} color={colors.ink} strokeWidth={1.5} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() =>
                navigation.navigate('ProductDetail', { productId: order.productId })
              }
              activeOpacity={0.8}
            >
              <Text style={styles.linkButtonText}>Xem sản phẩm</Text>
              <ChevronRight size={14} color={colors.ink} strokeWidth={1.5} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Total Amount Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tổng thanh toán</Text>

          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>Giá chốt phiên</Text>
            <Text style={styles.amountSubValue}>{formatVnd(order.totalAmount)}</Text>
          </View>

          {hasDeposit ? (
            <View style={styles.amountRow}>
              <Text style={styles.amountLabel}>Cọc đã khấu trừ</Text>
              <Text style={[styles.amountSubValue, { color: colors.emeraldStrong }]}>
                - {formatVnd(order.depositAmount)}
              </Text>
            </View>
          ) : null}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Cần thanh toán</Text>
            <Text style={styles.totalValue}>{formatVnd(payableAmount)}</Text>
          </View>
        </View>

        {/* Payment Method & Attempt Panel */}
        <PaymentPanel
          order={order}
          payment={payment}
          isPaymentLoading={paymentQuery.isLoading}
          isPaymentError={paymentQuery.isError}
          paymentErrorMessage={paymentQuery.error?.message}
          onRetryPaymentQuery={() => {
            void paymentQuery.refetch();
          }}
          isBuyer={isBuyer}
          selectedMethod={selectedMethod}
          onSelectMethod={setSelectedMethod}
          cards={cards}
          selectedCardId={effectiveCardId}
          onSelectCard={setSelectedCardId}
          isCardsLoading={cardsQuery.isLoading}
          isCardsError={cardsQuery.isError}
          onRetryCards={() => {
            void cardsQuery.refetch();
          }}
          onResumeVnpay={handleOpenVnpayWebView}
        />
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      {canCreatePayment ? (
        <SafeAreaView style={styles.footerSafe} edges={['bottom']}>
          <View style={styles.footerBar}>
            <View style={styles.footerAmountCol}>
              <Text style={styles.footerLabel}>Cần thanh toán</Text>
              <Text style={styles.footerAmount} numberOfLines={1}>
                {formatVnd(payableAmount)}
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.payButton,
                (createPaymentMutation.isPending ||
                  (selectedMethod === 'CARD' && !effectiveCardId)) &&
                  styles.payButtonDisabled,
              ]}
              onPress={handleRequestPayment}
              disabled={
                createPaymentMutation.isPending ||
                (selectedMethod === 'CARD' && !effectiveCardId)
              }
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {createPaymentMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.payButtonText} numberOfLines={1}>
                  {selectedMethod === 'CARD'
                    ? 'Thanh toán bằng thẻ'
                    : selectedMethod === 'VNPAY'
                      ? 'Thanh toán qua VNPay'
                      : 'Yêu cầu thanh toán COD'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      ) : isPendingPaymentAttempt ? (
        <SafeAreaView style={styles.footerSafe} edges={['bottom']}>
          <View style={styles.footerBar}>
            <View style={styles.footerAmountCol}>
              <Text style={styles.footerLabel}>
                {isPendingVnpay ? 'Trạng thái VNPay' : 'Trạng thái COD'}
              </Text>
              <Text style={styles.footerPendingText} numberOfLines={1}>
                {isPendingVnpay
                  ? isBuyer
                    ? 'Chờ hoàn tất thanh toán'
                    : 'Chờ người mua thanh toán'
                  : 'Chờ xác nhận thu tiền'}
              </Text>
            </View>

            {canResumeVnpay && isBuyer && payment?.paymentUrl ? (
              <TouchableOpacity
                style={styles.payButton}
                onPress={() => handleOpenVnpayWebView(payment.paymentUrl as string)}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.payButtonText} numberOfLines={1}>
                  Tiếp tục VNPay
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.refreshStatusBtn}
                onPress={handleRefresh}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <RotateCcw size={15} color={colors.ink} strokeWidth={1.5} />
                <Text style={styles.refreshStatusText}>Cập nhật</Text>
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

export default function OrderDetailScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Chi tiết đơn hàng">
      <OrderDetailScreenContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  skeletonWrap: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  orderCode: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 13,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  createdAtText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.subtle,
    marginTop: -spacing.xs,
  },
  rolePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  roleBuyer: {
    backgroundColor: colors.primaryContainer,
  },
  roleSeller: {
    backgroundColor: colors.amberSoft,
  },
  roleText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
  },
  roleTextBuyer: {
    color: colors.onPrimaryContainer,
  },
  roleTextSeller: {
    color: colors.amberStrong,
  },
  snapshotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  snapshotSkeletonCol: {
    flex: 1,
    gap: spacing.sm,
  },
  thumbWrap: {
    width: 68,
    height: 68,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexShrink: 0,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  snapshotInfo: {
    flex: 1,
    gap: 4,
  },
  productTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  metaText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  quickLinksRow: {
    paddingTop: spacing.md,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  linkButton: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  linkButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.ink,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 14,
    color: colors.ink,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  amountLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  amountSubValue: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  totalRow: {
    paddingTop: spacing.md,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  totalLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  totalValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 22,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  footerSafe: {
    backgroundColor: colors.surface,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
  },
  footerBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footerAmountCol: {
    flex: 1,
    gap: 2,
  },
  footerLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 11,
    color: colors.muted,
  },
  footerAmount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  footerPendingText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.amberStrong,
  },
  payButton: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  payButtonDisabled: {
    opacity: 0.65,
  },
  payButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
  refreshStatusBtn: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  refreshStatusText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
});
