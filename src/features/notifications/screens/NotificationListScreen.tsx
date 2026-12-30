import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Trash2,
  X,
} from 'lucide-react-native';
import type { Notification } from '../../../api/notification.api';
import { EmptyState, ErrorState, Skeleton, showToast } from '../../../components';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { NotificationItem } from '../components/NotificationItem';
import {
  notificationKeys,
  useDeleteAllNotificationsMutation,
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationAuthState,
  useNotificationsInfiniteQuery,
  type NotificationFilter,
} from '../hooks/useNotifications';
import { resolveNotificationTarget } from '../utils/notificationHelper';
import {
  formatMuteStatusLabel,
  getNotificationMuteState,
  hydrateNotificationMuteState,
  MUTE_PRESET_OPTIONS,
  setNotificationMutePreset,
  subscribeNotificationMute,
  type NotificationMutePreset,
  type NotificationMuteState,
} from '../utils/notificationMute';

const FILTER_OPTIONS: { key: NotificationFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'UNREAD', label: 'Chưa đọc' },
  { key: 'READ', label: 'Đã đọc' },
];

function NotificationSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <Skeleton width={42} height={42} borderRadius={radius.md} />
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
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [muteModalVisible, setMuteModalVisible] = useState(false);
  const [muteState, setMuteState] = useState<NotificationMuteState>(() =>
    getNotificationMuteState()
  );

  const unreadCount = useAppSelector((state) => state.ui.unreadNotificationCount);
  const { canFetch, isCheckingAuth, refreshTokenPresence } = useNotificationAuthState();

  const {
    items,
    total,
    isLoading,
    isError,
    error,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useNotificationsInfiniteQuery(filter, canFetch);

  const { mutate: markAsRead } = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();
  const deleteMutation = useDeleteNotificationMutation();
  const deleteAllMutation = useDeleteAllNotificationsMutation();

  useEffect(() => {
    void hydrateNotificationMuteState().then(setMuteState);
    return subscribeNotificationMute(setMuteState);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setMuteState(getNotificationMuteState());
      void refreshTokenPresence().then((hasAuth) => {
        if (hasAuth) {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        }
      });
    }, [queryClient, refreshTokenPresence])
  );

  const handleRefresh = useCallback(() => {
    setIsManualRefreshing(true);
    void refreshTokenPresence()
      .then((hasAuth) => {
        if (hasAuth) {
          return Promise.all([
            refetch(),
            queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() }),
          ]);
        }
        return undefined;
      })
      .finally(() => {
        setIsManualRefreshing(false);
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
      if (target?.screen === 'SellerApplication') {
        navigation.navigate('SellerApplication');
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

  const handleMarkItemRead = useCallback(
    (item: Notification) => {
      if (!item?.id || item.isRead) return;
      markAsRead({
        id: item.id,
        wasUnread: true,
        notification: item,
      });
    },
    [markAsRead]
  );

  const handleDeleteItem = useCallback(
    (item: Notification) => {
      if (!item?.id) return;
      deleteMutation.mutate({
        id: item.id,
        wasUnread: !item.isRead,
      });
    },
    [deleteMutation]
  );

  const handleConfirmDeleteAll = useCallback(() => {
    Alert.alert(
      'Xóa tất cả thông báo?',
      'Toàn bộ thông báo trong hộp thư của bạn sẽ bị xóa vĩnh viễn và không thể khôi phục.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa tất cả',
          style: 'destructive',
          onPress: () => {
            deleteAllMutation.mutate();
          },
        },
      ]
    );
  }, [deleteAllMutation]);

  const handleSelectMutePreset = useCallback(async (preset: NotificationMutePreset) => {
    const next = await setNotificationMutePreset(preset);
    setMuteState(next);
    setMuteModalVisible(false);
    showToast({
      type: 'info',
      title:
        preset === 'off'
          ? 'Đã bật lại thông báo đẩy'
          : 'Đã tạm ẩn popup thông báo đẩy',
      message:
        preset === 'off'
          ? 'Bạn sẽ nhận popup và rung khi có thông báo mới.'
          : 'Số đếm chưa đọc và hộp thư vẫn cập nhật bình thường.',
    });
  }, []);

  const isMuted = muteState.mode === 'forever' || muteState.mode === 'until';
  const muteLabel = formatMuteStatusLabel(muteState);
  const isBulkBusy = markAllMutation.isPending || deleteAllMutation.isPending;

  const renderItem = useCallback(
    ({ item }: { item: Notification }) => (
      <NotificationItem
        item={item}
        onPress={handlePressItem}
        onMarkRead={handleMarkItemRead}
        onDelete={handleDeleteItem}
        disabled={deleteMutation.isPending}
      />
    ),
    [deleteMutation.isPending, handleDeleteItem, handleMarkItemRead, handlePressItem]
  );

  const renderHeader = () => (
    <View style={styles.headerSection}>
      <View style={styles.summaryTopRow}>
        <Text style={styles.summaryText}>
          <Text style={styles.summaryCount}>{unreadCount}</Text> chưa đọc
        </Text>

        <TouchableOpacity
          style={[styles.mutePill, isMuted && styles.mutePillActive]}
          onPress={() => setMuteModalVisible(true)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Cài đặt ẩn popup thông báo"
        >
          {isMuted ? (
            <BellOff size={14} color={colors.amberStrong} strokeWidth={1.9} />
          ) : (
            <Bell size={14} color={colors.muted} strokeWidth={1.8} />
          )}
          <Text
            style={[styles.mutePillText, isMuted && styles.mutePillTextActive]}
            numberOfLines={1}
          >
            {muteLabel}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Bulk actions */}
      <View style={styles.bulkActionsRow}>
        <TouchableOpacity
          style={[
            styles.bulkBtn,
            (unreadCount === 0 || isBulkBusy) && styles.bulkBtnDisabled,
          ]}
          onPress={() => markAllMutation.mutate()}
          disabled={unreadCount === 0 || isBulkBusy}
          activeOpacity={0.85}
        >
          <CheckCheck
            size={15}
            color={unreadCount === 0 || isBulkBusy ? colors.subtle : colors.primary}
            strokeWidth={2}
          />
          <Text
            style={[
              styles.bulkBtnText,
              (unreadCount === 0 || isBulkBusy) && styles.bulkBtnTextDisabled,
            ]}
          >
            Đọc tất cả
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.bulkBtnDelete,
            ((items.length === 0 && total === 0) || isBulkBusy) &&
              styles.bulkBtnDisabled,
          ]}
          onPress={handleConfirmDeleteAll}
          disabled={(items.length === 0 && total === 0) || isBulkBusy}
          activeOpacity={0.85}
        >
          <Trash2
            size={15}
            color={
              (items.length === 0 && total === 0) || isBulkBusy
                ? colors.subtle
                : colors.dangerStrong
            }
            strokeWidth={1.9}
          />
          <Text
            style={[
              styles.bulkBtnDeleteText,
              ((items.length === 0 && total === 0) || isBulkBusy) &&
                styles.bulkBtnTextDisabled,
            ]}
          >
            Xóa tất cả
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filter pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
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
        <Text style={styles.footerLoadingText}>Đang tải thêm thông báo...</Text>
      </View>
    );
  };

  if (!isCheckingAuth && !canFetch) {
    return (
      <View style={styles.container}>
        <View style={styles.centerWrap}>
          <EmptyState
            icon={<BellOff size={24} color={colors.muted} strokeWidth={1.6} />}
            title="Đăng nhập để xem thông báo"
            description="Theo dõi biến động giá đấu, phiên thắng cuộc và trạng thái thanh toán theo thời gian thực."
            actionLabel="Đăng nhập ngay"
            onAction={() => navigation.navigate('Auth', { screen: 'Login' })}
          />
        </View>
      </View>
    );
  }

  if (isCheckingAuth || (isLoading && items.length === 0)) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <NotificationSkeletonList />
      </View>
    );
  }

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
                <CheckCircle2 size={24} color={colors.emeraldStrong} strokeWidth={1.6} />
              ) : (
                <BellOff size={24} color={colors.muted} strokeWidth={1.6} />
              )
            }
            title={
              filter === 'UNREAD'
                ? 'Không có thông báo chưa đọc'
                : filter === 'READ'
                  ? 'Chưa có thông báo đã đọc'
                  : 'Chưa có thông báo nào'
            }
            description={
              filter === 'UNREAD'
                ? 'Bạn đã xem hết tất cả thông báo mới nhất.'
                : 'Thông báo khi bị vượt giá, thắng phiên hoặc thanh toán thành công sẽ xuất hiện tại đây.'
            }
            actionLabel={filter !== 'ALL' ? 'Xem tất cả thông báo' : undefined}
            onAction={filter !== 'ALL' ? () => setFilter('ALL') : undefined}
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

      {/* Mute In-App Toast Bottom Sheet */}
      <Modal
        visible={muteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMuteModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setMuteModalVisible(false)}
          />
          <SafeAreaView style={styles.modalSheet} edges={['bottom']}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ẩn popup thông báo đẩy</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setMuteModalVisible(false)}
                activeOpacity={0.8}
                accessibilityLabel="Đóng"
              >
                <X size={20} color={colors.ink} strokeWidth={1.8} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              Chỉ tắt popup &amp; rung khi có sự kiện mới. Số đếm trên chuông và danh sách
              thông báo vẫn cập nhật bình thường.
            </Text>

            <View style={styles.presetList}>
              {MUTE_PRESET_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.preset}
                  style={[
                    styles.presetRow,
                    option.preset === 'off' && styles.presetRowRestore,
                  ]}
                  onPress={() => {
                    void handleSelectMutePreset(option.preset);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.presetTextCol}>
                    <Text
                      style={[
                        styles.presetLabel,
                        option.preset === 'off' && styles.presetLabelRestore,
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text style={styles.presetDescription}>{option.description}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </SafeAreaView>
        </View>
      </Modal>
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
    gap: spacing.sm + 2,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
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
  mutePill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mutePillActive: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amberBorder,
  },
  mutePillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.muted,
  },
  mutePillTextActive: {
    color: colors.amberStrong,
  },
  bulkActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bulkBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bulkBtnDelete: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bulkBtnDisabled: {
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    opacity: 0.6,
  },
  bulkBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.primary,
  },
  bulkBtnDeleteText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  bulkBtnTextDisabled: {
    color: colors.subtle,
  },
  filterRow: {
    gap: spacing.sm,
  },
  filterPill: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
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
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeActive: {
    backgroundColor: colors.dangerStrong,
  },
  filterBadgeText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    color: colors.dangerStrong,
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
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  skeletonBody: {
    flex: 1,
    gap: spacing.sm,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.md,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.outline,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  modalTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    color: colors.ink,
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubtitle: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  presetList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  presetRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
  },
  presetRowRestore: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  presetTextCol: {
    gap: 2,
  },
  presetLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 15,
    color: colors.ink,
  },
  presetLabelRestore: {
    color: colors.onPrimaryContainer,
  },
  presetDescription: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
});
