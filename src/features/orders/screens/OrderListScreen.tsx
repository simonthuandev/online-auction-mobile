import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Receipt } from 'lucide-react-native';
import type { Order } from '../../../api/order.api';
import { EmptyState, ErrorState, Skeleton } from '../../../components';
import { formatVnd } from '../../../lib/money';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { OrderCard } from '../components/OrderCard';
import {
  useOrdersInfiniteQuery,
  type OrderStatusFilter,
} from '../hooks/useOrders';
import { sumPendingBuyerOrdersTotal } from '../utils/orderHelper';

const STATUS_CHIPS: { key: OrderStatusFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
  { key: 'PAID', label: 'Đã thanh toán' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

function OrderSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <View style={styles.skeletonTop}>
            <Skeleton width={90} height={14} />
            <Skeleton width={96} height={20} borderRadius={radius.sm} />
          </View>
          <View style={styles.skeletonRow}>
            <Skeleton width={64} height={64} borderRadius={radius.md} />
            <View style={styles.skeletonInfo}>
              <Skeleton width="85%" height={16} />
              <Skeleton width="55%" height={13} />
              <Skeleton width="45%" height={18} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export default function OrderListScreen() {
  const navigation = useNavigation<AppNavigationProp>();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const isAdmin = user?.role === 'ADMIN';
  const canViewOrders = isAuthenticated && !isAdmin;
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('ALL');

  const {
    items,
    isLoading,
    isError,
    error,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useOrdersInfiniteQuery(statusFilter, canViewOrders);

  // Also fetch ALL page 1 lightly for accurate pending-payment summary across filter tabs
  const summaryQuery = useOrdersInfiniteQuery('ALL', canViewOrders);
  const { refetch: refetchSummary } = summaryQuery;
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!canViewOrders) return;
      void refetch();
      if (statusFilter !== 'ALL') {
        void refetchSummary();
      }
    }, [canViewOrders, refetch, refetchSummary, statusFilter])
  );

  const pendingSummary = useMemo(
    () => sumPendingBuyerOrdersTotal(summaryQuery.items, user?.id),
    [summaryQuery.items, user?.id]
  );

  const handleRefresh = useCallback(() => {
    if (!canViewOrders) return;
    setIsManualRefreshing(true);
    const task =
      statusFilter === 'ALL'
        ? refetch()
        : Promise.all([refetch(), refetchSummary()]);
    void task.finally(() => {
      setIsManualRefreshing(false);
    });
  }, [canViewOrders, refetch, refetchSummary, statusFilter]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const handlePressOrder = useCallback(
    (order: Order) => {
      if (!order?.id) return;
      navigation.navigate('OrderDetail', { orderId: order.id });
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: { item: Order }) => (
      <OrderCard
        order={item}
        currentUserId={user?.id}
        onPress={handlePressOrder}
      />
    ),
    [handlePressOrder, user?.id]
  );

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      {/* Pending Payment Summary Card */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Cần thanh toán</Text>
        <Text style={styles.summaryAmount} numberOfLines={1}>
          {formatVnd(pendingSummary.total)}
        </Text>
        <Text style={styles.summaryCaption}>
          {pendingSummary.count} đơn mua đang chờ thanh toán · COD / VNPay
        </Text>
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {STATUS_CHIPS.map((chip) => {
          const isActive = statusFilter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              style={[styles.chip, isActive && styles.chipActive]}
              onPress={() => setStatusFilter(chip.key)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderFooter = () => {
    if (!isFetchingNextPage) {
      return <View style={styles.footerSpacer} />;
    }
    return (
      <View style={styles.footerLoading}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.footerLoadingText}>Đang tải thêm đơn hàng...</Text>
      </View>
    );
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.centerWrap}>
        <EmptyState
          icon={<Receipt size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Đăng nhập để xem đơn hàng"
          description="Theo dõi các đơn hàng bạn đã thắng đấu giá hoặc bán thành công và hoàn tất thanh toán (COD / VNPay)."
          actionLabel="Đăng nhập ngay"
          onAction={() => navigation.navigate('Auth', { screen: 'Login' })}
        />
      </View>
    );
  }

  if (isAdmin) {
    return (
      <View style={styles.centerWrap}>
        <EmptyState
          icon={<Receipt size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Tài khoản Quản trị viên"
          description="Tài khoản Quản trị viên không có đơn mua cá nhân. Vui lòng quản lý đơn hàng và giao hàng trên cổng Web Quản trị."
        />
      </View>
    );
  }

  if (isLoading && items.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <OrderSkeletonList />
      </View>
    );
  }

  if (isError && items.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <ErrorState
          title="Không thể tải danh sách đơn hàng"
          message={error?.message}
          onRetry={handleRefresh}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <EmptyState
            icon={<Receipt size={24} color={colors.muted} strokeWidth={1.5} />}
            title={
              statusFilter === 'ALL'
                ? 'Chưa có đơn hàng nào'
                : 'Không có đơn hàng ở trạng thái này'
            }
            description={
              statusFilter === 'ALL'
                ? 'Đơn hàng sẽ tự động được tạo khi bạn thắng phiên đấu giá.'
                : 'Thử chọn trạng thái khác hoặc kéo xuống để làm mới.'
            }
            actionLabel={statusFilter === 'ALL' ? 'Khám phá đấu giá' : 'Xem tất cả'}
            onAction={() => {
              if (statusFilter === 'ALL') {
                navigation.navigate('MainTabs', { screen: 'Auctions' });
              } else {
                setStatusFilter('ALL');
              }
            }}
          />
        }
        ListFooterComponent={renderFooter}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.listContent}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={isManualRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  centerWrap: {
    flex: 1,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    flexGrow: 1,
  },
  headerBlock: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 4,
  },
  summaryLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  summaryAmount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 24,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  summaryCaption: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  chipsRow: {
    gap: spacing.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.ink,
  },
  chipTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
  },
  separator: {
    height: spacing.md,
  },
  footerSpacer: {
    height: spacing.lg,
  },
  footerLoading: {
    paddingVertical: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  footerLoadingText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  skeletonList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  skeletonTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  skeletonInfo: {
    flex: 1,
    gap: spacing.sm,
  },
});

