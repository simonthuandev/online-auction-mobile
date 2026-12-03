import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { BellOff, CheckCircle2 } from 'lucide-react-native';
import type { Notification } from '../../../api/notification.api';
import { EmptyState, ErrorState, Skeleton, showToast } from '../../../components';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { NotificationItem } from '../components/NotificationItem';
import {
  notificationKeys,
  useMarkNotificationReadMutation,
  useNotificationAuthState,
  useNotificationsInfiniteQuery,
  type NotificationFilter,
} from '../hooks/useNotifications';
import { resolveNotificationTarget } from '../utils/notificationHelper';
import { useQueryClient } from '@tanstack/react-query';

const FILTER_OPTIONS: { key: NotificationFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'UNREAD', label: 'Chưa đọc' },
];

function NotificationSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <Skeleton width={40} height={40} borderRadius={radius.md} />
          <View style={styles.skeletonBody}>
            <Skeleton width="72%" height={15} />
            <Skeleton width="95%" height={13} />
            <Skeleton width="45%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function NotificationListScreen() {
  const navigation = useNavigation<AppNavigationProp>();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<NotificationFilter>('ALL');

  const unreadCount = useAppSelector((state) => state.ui.unreadNotificationCount);
  const { canFetch, isCheckingAuth, refreshTokenPresence } = useNotificationAuthState();

  const {
    items,
    isLoading,
    isError,
    error,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useNotificationsInfiniteQuery(filter, canFetch);

  const { mutate: markAsRead } = useMarkNotificationReadMutation();

  useFocusEffect(
    useCallback(() => {
      void refreshTokenPresence().then((hasAuth) => {
        if (hasAuth) {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        }
      });
    }, [queryClient, refreshTokenPresence])
  );

  const handleRefresh = useCallback(() => {
    void refreshTokenPresence().then((hasAuth) => {
      if (hasAuth) {
        void refetch();
        void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      }
    });
  }, [queryClient, refetch, refreshTokenPresence]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const handlePressItem = useCallback(
    (item: Notification) => {
      if (!item?.id) return;

      if (!item.isRead) {
        markAsRead({
          id: item.id,
          wasUnread: true,
          notification: item,
        });
      }

      const target = resolveNotificationTarget(item);
      if (target?.screen === 'AuctionRoom') {
        navigation.navigate('AuctionRoom', target.params);
        return;
      }
      if (target?.screen === 'OrderDetail') {
        navigation.navigate('OrderDetail', target.params);
        return;
      }

      showToast({
        type: 'info',
        title: item.title ?? 'Thông báo',
        message: item.message || 'Thông báo này không có liên kết chi tiết.',
      });
    },
    [markAsRead, navigation]
  );

  const renderItem = useCallback(
    ({ item }: { item: Notification }) => (
      <NotificationItem item={item} onPress={handlePressItem} />
    ),
    [handlePressItem]
  );

  const renderHeader = () => (
    <View style={styles.headerSection}>
      <Text style={styles.summaryText}>
        <Text style={styles.summaryCount}>{unreadCount}</Text> thông báo chưa đọc
      </Text>

      <View style={styles.filterRow}>
        {FILTER_OPTIONS.map((option) => {
          const isActive = filter === option.key;
          return (
            <TouchableOpacity
              key={option.key}
              style={[styles.filterPill, isActive && styles.filterPillActive]}
              onPress={() => setFilter(option.key)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                {option.label}
              </Text>
              {option.key === 'UNREAD' && unreadCount > 0 ? (
                <View style={[styles.filterBadge, isActive && styles.filterBadgeActive]}>
                  <Text
                    style={[
                      styles.filterBadgeText,
                      isActive && styles.filterBadgeTextActive,
                    ]}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderFooter = () => {
    if (!isFetchingNextPage) {
      return <View style={styles.footerSpacer} />;
    }
    return (
      <View style={styles.footerLoading}>
        <ActivityIndicator size="small" color={colors.vermilion} />
        <Text style={styles.footerLoadingText}>Đang tải thêm thông báo...</Text>
      </View>
    );
  };

  // Unauthenticated state (prevents spurious 401 calls when user is guest)
  if (!isCheckingAuth && !canFetch) {
    return (
      <View style={styles.container}>
        <View style={styles.centerWrap}>
          <EmptyState
            icon={<BellOff size={24} color={colors.muted} strokeWidth={1.5} />}
            title="Đăng nhập để xem thông báo"
            description="Theo dõi biến động giá đấu, phiên thắng cuộc và trạng thái thanh toán theo thời gian thực."
            actionLabel="Đăng nhập ngay"
            onAction={() => navigation.navigate('Auth', { screen: 'Login' })}
          />
        </View>
      </View>
    );
  }

  // Initial loading skeleton
  if (isCheckingAuth || (isLoading && items.length === 0)) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <NotificationSkeletonList />
      </View>
    );
  }

  // Initial error state
  if (isError && items.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <ErrorState
          title="Không thể tải thông báo"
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
            icon={
              filter === 'UNREAD' ? (
                <CheckCircle2 size={24} color={colors.emerald} strokeWidth={1.5} />
              ) : (
                <BellOff size={24} color={colors.muted} strokeWidth={1.5} />
              )
            }
            title={
              filter === 'UNREAD'
                ? 'Không có thông báo chưa đọc'
                : 'Chưa có thông báo nào'
            }
            description={
              filter === 'UNREAD'
                ? 'Bạn đã xem hết tất cả thông báo mới nhất.'
                : 'Thông báo khi bị vượt giá, thắng phiên hoặc thanh toán thành công sẽ xuất hiện tại đây.'
            }
            actionLabel={filter === 'UNREAD' ? 'Xem tất cả thông báo' : undefined}
            onAction={filter === 'UNREAD' ? () => setFilter('ALL') : undefined}
          />
        }
        ListFooterComponent={renderFooter}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.listContent}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isFetchingNextPage}
            onRefresh={handleRefresh}
            tintColor={colors.vermilion}
            colors={[colors.vermilion]}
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
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    flexGrow: 1,
  },
  headerSection: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  summaryText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.muted,
  },
  summaryCount: {
    ...typography.mono,
    fontFamily: fontFamily.monoBold,
    color: colors.ink,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  filterPill: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  filterPillActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  filterText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  filterTextActive: {
    color: colors.white,
  },
  filterBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: radius.full,
    backgroundColor: colors.vermilionSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeActive: {
    backgroundColor: colors.vermilion,
  },
  filterBadgeText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    color: colors.vermilion,
    fontVariant: ['tabular-nums'],
  },
  filterBadgeTextActive: {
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
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  skeletonBody: {
    flex: 1,
    gap: spacing.sm,
  },
});
