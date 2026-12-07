import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Gavel, Search, X } from 'lucide-react-native';
import type { Auction } from '../../../api/auction.api';
import { EmptyState, ErrorState, Skeleton } from '../../../components';
import type { AppNavigationProp } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { useDebouncedValue } from '../../products/hooks/useDebouncedValue';
import { AuctionCard } from '../components/AuctionCard';
import { useAuctionsInfiniteQuery, type AuctionTabStatus } from '../hooks/useAuctions';

const TABS: { key: AuctionTabStatus; label: string; isLive?: boolean }[] = [
  { key: 'ACTIVE', label: 'Đang diễn ra', isLive: true },
  { key: 'PENDING', label: 'Sắp mở' },
  { key: 'ENDED', label: 'Đã kết thúc' },
];

function AuctionSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <Skeleton width={96} height={96} borderRadius={radius.md} />
          <View style={styles.skeletonBody}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="95%" height={18} />
            <Skeleton width="75%" height={20} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function AuctionListScreen() {
  const navigation = useNavigation<AppNavigationProp>();
  const [activeTab, setActiveTab] = useState<AuctionTabStatus>('ACTIVE');
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const {
    items,
    total,
    isLoading,
    isError,
    error,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useAuctionsInfiniteQuery({
    status: activeTab,
    search: debouncedSearch,
  });

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  const handlePressAuction = useCallback(
    (auction: Auction) => {
      if (!auction?.id) return;
      navigation.navigate('AuctionRoom', { auctionId: auction.id });
    },
    [navigation]
  );

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const renderItem = useCallback(
    ({ item }: { item: Auction }) => (
      <AuctionCard
        auction={item}
        onPress={handlePressAuction}
        onCountdownExpire={handleRefresh}
      />
    ),
    [handlePressAuction, handleRefresh]
  );

  const renderFooter = () => {
    if (!isFetchingNextPage) {
      return <View style={styles.footerSpacer} />;
    }
    return (
      <View style={styles.footerLoading}>
        <ActivityIndicator size="small" color={colors.vermilion} />
        <Text style={styles.footerLoadingText}>Đang tải thêm phiên đấu giá...</Text>
      </View>
    );
  };

  const hasSearch = Boolean(debouncedSearch.trim());
  const emptyTitle = hasSearch
    ? 'Không tìm thấy phiên đấu giá phù hợp'
    : activeTab === 'ACTIVE'
      ? 'Chưa có phiên đấu giá đang diễn ra'
      : activeTab === 'PENDING'
        ? 'Chưa có phiên đấu giá sắp mở'
        : 'Chưa có phiên đấu giá đã kết thúc';

  const emptyDescription = hasSearch
    ? 'Thử đổi từ khóa tìm kiếm hoặc chuyển sang trạng thái khác.'
    : 'Kéo xuống để làm mới danh sách phiên đấu giá mới nhất.';

  return (
    <View style={styles.container}>
      {/* Fixed Segmented Tabs + Search Bar */}
      <View style={styles.filterPanel}>
        <View style={styles.tabBar} accessibilityRole="tablist">
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabButton, isSelected && styles.tabButtonActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
              >
                {tab.isLive ? (
                  <View
                    style={[
                      styles.liveDot,
                      !isSelected && styles.liveDotMuted,
                    ]}
                  />
                ) : null}
                <Text
                  style={[styles.tabLabel, isSelected && styles.tabLabelActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search size={17} color={colors.muted} strokeWidth={1.5} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Tìm theo tên sản phẩm..."
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {searchInput.length > 0 ? (
            <TouchableOpacity
              accessibilityLabel="Xóa từ khóa tìm kiếm"
              onPress={() => setSearchInput('')}
              style={styles.clearBtn}
              activeOpacity={0.75}
            >
              <X size={16} color={colors.muted} strokeWidth={1.5} />
            </TouchableOpacity>
          ) : null}
        </View>

        {!isLoading && !isError ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>
              <Text style={styles.summaryCount}>{total}</Text> phiên đấu giá
            </Text>
            {hasSearch ? (
              <TouchableOpacity onPress={() => setSearchInput('')} activeOpacity={0.75}>
                <Text style={styles.resetText}>Xóa tìm kiếm</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Auction List */}
      {isLoading && items.length === 0 ? (
        <AuctionSkeletonList />
      ) : isError && items.length === 0 ? (
        <View style={styles.stateWrap}>
          <ErrorState
            title="Không thể tải danh sách đấu giá"
            message={error?.message}
            onRetry={handleRefresh}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<Gavel size={24} color={colors.muted} strokeWidth={1.5} />}
              title={emptyTitle}
              description={emptyDescription}
              actionLabel={hasSearch ? 'Xóa tìm kiếm' : 'Làm mới'}
              onAction={hasSearch ? () => setSearchInput('') : handleRefresh}
            />
          }
          ListFooterComponent={renderFooter}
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
          keyboardDismissMode="on-drag"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  filterPanel: {
    backgroundColor: colors.canvas,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  tabButton: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  tabButtonActive: {
    backgroundColor: colors.stone,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.vermilion,
  },
  liveDotMuted: {
    backgroundColor: colors.muted,
    opacity: 0.55,
  },
  tabLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  tabLabelActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.vermilion,
  },
  searchBox: {
    height: layout.minTouchTarget,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBoxFocused: {
    borderColor: colors.ink,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.ink,
  },
  clearBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  summaryText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  summaryCount: {
    ...typography.mono,
    fontSize: 12,
    fontFamily: fontFamily.monoSemiBold,
    color: colors.ink,
  },
  resetText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.vermilion,
  },
  stateWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.lg,
    flexGrow: 1,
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
    padding: spacing.lg,
    gap: spacing.md,
  },
  skeletonCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  skeletonBody: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});

