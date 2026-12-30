import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import { Gavel, Search, SlidersHorizontal, X } from 'lucide-react-native';
import type { Auction, AuctionSort } from '../../../api/auction.api';
import { EmptyState, ErrorState, Skeleton } from '../../../components';
import { formatVnd } from '../../../lib/money';
import type { AppNavigationProp } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { useDebouncedValue } from '../../products/hooks/useDebouncedValue';
import { useCategoriesQuery } from '../../products/hooks/useProducts';
import { AuctionCard } from '../components/AuctionCard';
import {
  AuctionFilterModal,
  DEFAULT_AUCTION_FILTER_VALUES,
  type AuctionFilterValues,
} from '../components/AuctionFilterModal';
import {
  useAuctionsInfiniteQuery,
  type AuctionTabStatus,
} from '../hooks/useAuctions';

const TABS: { key: AuctionTabStatus; label: string; isLive?: boolean }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'ACTIVE', label: 'Đang diễn ra', isLive: true },
  { key: 'PENDING', label: 'Sắp mở' },
  { key: 'ENDED', label: 'Đã kết thúc' },
];

const SORT_LABELS: Record<NonNullable<AuctionSort>, string> = {
  newest: 'Mới nhất',
  ending_soon: 'Sắp kết thúc',
  starting_soon: 'Sắp mở bán',
  price_asc: 'Giá thấp → cao',
  price_desc: 'Giá cao → thấp',
};

function AuctionSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <Skeleton width={100} height={100} borderRadius={radius.md} />
          <View style={styles.skeletonBody}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="95%" height={18} />
            <Skeleton width="75%" height={22} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function AuctionListScreen() {
  const navigation = useNavigation<AppNavigationProp>();
  const isFocused = useIsFocused();
  const [activeTab, setActiveTab] = useState<AuctionTabStatus>('ACTIVE');
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filters, setFilters] = useState<AuctionFilterValues>(
    DEFAULT_AUCTION_FILTER_VALUES
  );
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const { categories, categoryMap } = useCategoriesQuery();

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
  } = useAuctionsInfiniteQuery(
    {
      status: activeTab,
      search: debouncedSearch,
      categoryId: filters.categoryId,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      sort: filters.sort,
    },
    { refetchIntervalMs: isFocused ? 10_000 : false }
  );

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  const activeFilterBadgeCount = useMemo(() => {
    let count = 0;
    if (filters.categoryId) count += 1;
    if (filters.minPrice.trim() || filters.maxPrice.trim()) count += 1;
    if (filters.sort !== 'newest') count += 1;
    return count;
  }, [filters]);

  const hasAnyFilter =
    Boolean(debouncedSearch.trim()) || activeFilterBadgeCount > 0;

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setFilters(DEFAULT_AUCTION_FILTER_VALUES);
  }, []);

  const handlePressAuction = useCallback(
    (auction: Auction) => {
      if (!auction?.id) return;
      navigation.navigate('AuctionRoom', { auctionId: auction.id });
    },
    [navigation]
  );

  const handleRefresh = useCallback(() => {
    setIsManualRefreshing(true);
    void refetch().finally(() => {
      setIsManualRefreshing(false);
    });
  }, [refetch]);

  const handleAutoRefresh = useCallback(() => {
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
        onCountdownExpire={handleAutoRefresh}
      />
    ),
    [handleAutoRefresh, handlePressAuction]
  );

  const renderFooter = () => {
    if (!isFetchingNextPage) {
      return <View style={styles.footerSpacer} />;
    }
    return (
      <View style={styles.footerLoading}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.footerLoadingText}>Đang tải thêm phiên đấu giá...</Text>
      </View>
    );
  };

  const priceRangeChipLabel = useMemo(() => {
    const min = filters.minPrice.trim();
    const max = filters.maxPrice.trim();
    if (min && max) return `${formatVnd(min)} – ${formatVnd(max)}`;
    if (min) return `Từ ${formatVnd(min)}`;
    if (max) return `Đến ${formatVnd(max)}`;
    return null;
  }, [filters.maxPrice, filters.minPrice]);

  const emptyTitle = hasAnyFilter
    ? 'Không tìm thấy phiên đấu giá phù hợp'
    : activeTab === 'ACTIVE'
      ? 'Chưa có phiên đấu giá đang diễn ra'
      : activeTab === 'PENDING'
        ? 'Chưa có phiên đấu giá sắp mở'
        : activeTab === 'ENDED'
          ? 'Chưa có phiên đấu giá đã kết thúc'
          : 'Chưa có phiên đấu giá nào';

  const emptyDescription = hasAnyFilter
    ? 'Thử đổi từ khóa, khoảng giá hoặc chuyển sang trạng thái khác.'
    : 'Kéo xuống để làm mới danh sách phiên đấu giá mới nhất.';

  return (
    <View style={styles.container}>
      {/* Fixed Segmented Tabs + Search + Filter Trigger */}
      <View style={styles.filterPanel}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
          accessibilityRole="tablist"
        >
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabPill, isSelected && styles.tabPillActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
              >
                {tab.isLive ? (
                  <View
                    style={[
                      styles.liveDot,
                      isSelected ? styles.liveDotActive : styles.liveDotIdle,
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
        </ScrollView>

        <View style={styles.searchRow}>
          <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
            <Search size={18} color={colors.subtle} strokeWidth={1.7} />
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Tìm theo tên sản phẩm..."
              placeholderTextColor={colors.subtle}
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
                <X size={16} color={colors.muted} strokeWidth={1.8} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[
              styles.filterButton,
              activeFilterBadgeCount > 0 && styles.filterButtonActive,
            ]}
            onPress={() => setFilterModalVisible(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Mở bộ lọc đấu giá"
          >
            <SlidersHorizontal
              size={18}
              color={activeFilterBadgeCount > 0 ? colors.white : colors.ink}
              strokeWidth={1.8}
            />
            {activeFilterBadgeCount > 0 ? (
              <View style={styles.filterCountBadge}>
                <Text style={styles.filterCountText}>{activeFilterBadgeCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Active Filter Summary Chips */}
        {activeFilterBadgeCount > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {filters.sort !== 'newest' ? (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => setFilters((prev) => ({ ...prev, sort: 'newest' }))}
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>
                  {SORT_LABELS[filters.sort]}
                </Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}

            {filters.categoryId ? (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() =>
                  setFilters((prev) => ({ ...prev, categoryId: undefined }))
                }
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>
                  {categoryMap[filters.categoryId]?.name ?? 'Danh mục'}
                </Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}

            {priceRangeChipLabel ? (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() =>
                  setFilters((prev) => ({ ...prev, minPrice: '', maxPrice: '' }))
                }
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>{priceRangeChipLabel}</Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        ) : null}

        {!isLoading && !isError ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>
              <Text style={styles.summaryCount}>{total}</Text> phiên đấu giá
            </Text>
            {hasAnyFilter ? (
              <TouchableOpacity onPress={handleResetFilters} activeOpacity={0.75}>
                <Text style={styles.resetText}>Xóa bộ lọc</Text>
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
              icon={<Gavel size={24} color={colors.muted} strokeWidth={1.6} />}
              title={emptyTitle}
              description={emptyDescription}
              actionLabel={hasAnyFilter ? 'Xóa bộ lọc' : 'Làm mới'}
              onAction={hasAnyFilter ? handleResetFilters : handleRefresh}
            />
          }
          ListFooterComponent={renderFooter}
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
          keyboardDismissMode="on-drag"
        />
      )}

      <AuctionFilterModal
        visible={filterModalVisible}
        categories={categories}
        values={filters}
        onClose={() => setFilterModalVisible(false)}
        onApply={setFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  filterPanel: {
    backgroundColor: colors.surface,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  tabsRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  tabPill: {
    minHeight: 38,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  liveDotActive: {
    backgroundColor: colors.white,
  },
  liveDotIdle: {
    backgroundColor: colors.danger,
  },
  tabLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.ink,
  },
  tabLabelActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
  },
  searchRow: {
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBox: {
    flex: 1,
    height: layout.minTouchTarget,
    backgroundColor: colors.surfaceLow,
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
    backgroundColor: colors.surface,
    borderColor: colors.primary,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    color: colors.ink,
  },
  clearBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterCountBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.full,
    backgroundColor: colors.dangerStrong,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  filterCountText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 10,
    color: colors.white,
  },
  chipsRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  activeChip: {
    minHeight: 30,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  activeChipText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.onPrimaryContainer,
  },
  summaryRow: {
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  summaryText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  summaryCount: {
    ...typography.mono,
    fontSize: 13,
    fontFamily: fontFamily.monoSemiBold,
    color: colors.ink,
  },
  resetText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.primary,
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
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  skeletonBody: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
});
