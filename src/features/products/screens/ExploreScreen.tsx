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
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import {
  PackageSearch,
  Search,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react-native';
import type {
  Category,
  Product,
  ProductCondition,
  ProductSort,
} from '../../../api/product.api';
import { EmptyState, ErrorBoundary, ErrorState } from '../../../components';
import type { AppNavigationProp, MainTabsParamList } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { ProductCard } from '../components/ProductCard';
import {
  DEFAULT_PRODUCT_FILTER_VALUES,
  ProductFilterModal,
  type ProductFilterValues,
} from '../components/ProductFilterModal';
import { ProductGridSkeleton } from '../components/ProductGridSkeleton';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  useCategoriesQuery,
  useProductsInfiniteQuery,
  type PublicProductStatus,
} from '../hooks/useProducts';
import { getConditionLabel } from '../utils/productHelper';

type CategoryChipItem = {
  id: string;
  name: string;
};

const ALL_CATEGORY_ITEM: CategoryChipItem = {
  id: 'ALL',
  name: 'Mọi danh mục',
};

const STATUS_LABELS: Record<PublicProductStatus, string> = {
  READY: 'Sẵn sàng',
  RESERVED: 'Đang giữ chỗ',
  IN_AUCTION: 'Đang đấu giá',
  SOLD: 'Đã bán',
};

const SORT_LABELS: Record<NonNullable<ProductSort>, string> = {
  newest: 'Mới nhất',
  oldest: 'Cũ nhất',
  title_asc: 'Tên A → Z',
  title_desc: 'Tên Z → A',
};

function ExploreScreenContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const route = useRoute<RouteProp<MainTabsParamList, 'Explore'>>();
  const { width: windowWidth } = useWindowDimensions();

  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filters, setFilters] = useState<ProductFilterValues>(
    DEFAULT_PRODUCT_FILTER_VALUES
  );
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const routeSellerId = route.params?.sellerId;
  const routeSellerName = route.params?.sellerName;
  const sellerFilter = useMemo(
    () =>
      routeSellerId
        ? {
            id: routeSellerId,
            name:
              routeSellerName ||
              `Người bán #${routeSellerId.slice(0, 6).toUpperCase()}`,
          }
        : null,
    [routeSellerId, routeSellerName]
  );

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const categoriesQuery = useCategoriesQuery();
  const productsQuery = useProductsInfiniteQuery({
    categoryId: filters.categoryId,
    statuses: filters.statuses,
    condition: filters.condition,
    hasAppraisal: filters.hasAppraisal,
    sellerId: sellerFilter?.id,
    sort: filters.sort,
    search: debouncedSearch,
  });

  const {
    items,
    total,
    isLoading,
    isError,
    error,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch: refetchProducts,
  } = productsQuery;

  const {
    categories,
    categoryMap,
    refetch: refetchCategories,
  } = categoriesQuery;

  useFocusEffect(
    useCallback(() => {
      void refetchProducts();
    }, [refetchProducts])
  );

  const categoryChipData = useMemo<CategoryChipItem[]>(() => {
    const mapped = (categories ?? []).map((cat: Category) => ({
      id: cat.id,
      name: cat.name ?? 'Danh mục',
    }));
    return [ALL_CATEGORY_ITEM, ...mapped];
  }, [categories]);

  const cardWidth = useMemo(() => {
    const available = windowWidth - spacing.lg * 2 - spacing.md;
    return Math.max(140, Math.floor(available / 2));
  }, [windowWidth]);

  const activeFilterBadgeCount = useMemo(() => {
    let count = 0;
    if (filters.statuses.length > 0) count += 1;
    if (filters.condition) count += 1;
    if (filters.hasAppraisal === true) count += 1;
    if (filters.sort !== 'newest') count += 1;
    return count;
  }, [filters]);

  const hasAnyActiveFilter =
    Boolean(debouncedSearch.trim()) ||
    Boolean(filters.categoryId) ||
    activeFilterBadgeCount > 0 ||
    Boolean(sellerFilter);

  const handleClearSellerFilter = useCallback(() => {
    (navigation as unknown as { setParams?: (params: MainTabsParamList['Explore']) => void }).setParams?.({
      sellerId: undefined,
      sellerName: undefined,
    });
  }, [navigation]);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setFilters(DEFAULT_PRODUCT_FILTER_VALUES);
    handleClearSellerFilter();
  }, [handleClearSellerFilter]);

  const handleRefresh = useCallback(() => {
    setIsManualRefreshing(true);
    void Promise.all([refetchProducts(), refetchCategories()]).finally(() => {
      setIsManualRefreshing(false);
    });
  }, [refetchCategories, refetchProducts]);

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const handlePressProduct = useCallback(
    (product: Product) => {
      if (!product?.id) return;
      navigation.navigate('ProductDetail', { productId: product.id });
    },
    [navigation]
  );

  const renderCategoryChip = useCallback(
    ({ item }: { item: CategoryChipItem }) => {
      const isActive =
        item.id === 'ALL' ? !filters.categoryId : filters.categoryId === item.id;
      return (
        <TouchableOpacity
          style={[styles.categoryChip, isActive && styles.categoryChipActive]}
          onPress={() =>
            setFilters((prev) => ({
              ...prev,
              categoryId: item.id === 'ALL' ? undefined : item.id,
            }))
          }
          activeOpacity={0.85}
          hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
          accessibilityRole="button"
          accessibilityState={{ selected: isActive }}
        >
          <Text
            style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}
            numberOfLines={1}
          >
            {item.name}
          </Text>
        </TouchableOpacity>
      );
    },
    [filters.categoryId]
  );

  const renderProductCard = useCallback(
    ({ item }: { item: Product }) => (
      <ProductCard
        product={item}
        categoryMap={categoryMap}
        onPress={handlePressProduct}
        style={{ width: cardWidth }}
      />
    ),
    [cardWidth, categoryMap, handlePressProduct]
  );

  const renderFooter = () => {
    if (!isFetchingNextPage) {
      return <View style={styles.footerSpacer} />;
    }
    return (
      <View style={styles.footerLoading}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.footerLoadingText}>Đang tải thêm sản phẩm...</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Fixed Search & Filter Header (outside FlatList so keyboard focus persists) */}
      <View style={styles.filterPanel}>
        <View style={styles.searchRow}>
          <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
            <Search size={18} color={colors.subtle} strokeWidth={1.7} />
            <TextInput
              value={searchInput}
              onChangeText={setSearchInput}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Tìm kiếm sản phẩm..."
              placeholderTextColor={colors.subtle}
              returnKeyType="search"
              autoCorrect={false}
              style={styles.searchInput}
            />
            {searchInput.length > 0 ? (
              <TouchableOpacity
                accessibilityLabel="Xóa từ khóa tìm kiếm"
                onPress={() => setSearchInput('')}
                style={styles.clearSearchBtn}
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
            accessibilityLabel="Mở bộ lọc và sắp xếp"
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

        {/* Seller Storefront Filter Banner */}
        {sellerFilter ? (
          <View style={styles.sellerBanner}>
            <View style={styles.sellerBannerLeft}>
              <Store size={15} color={colors.primary} strokeWidth={1.8} />
              <Text style={styles.sellerBannerText} numberOfLines={1}>
                Gian hàng: <Text style={styles.sellerBannerName}>{sellerFilter.name}</Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.sellerBannerClose}
              onPress={handleClearSellerFilter}
              activeOpacity={0.75}
              accessibilityLabel="Xóa lọc gian hàng"
            >
              <X size={15} color={colors.primary} strokeWidth={2} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Category Filter Bar */}
        <FlatList
          data={categoryChipData}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          renderItem={renderCategoryChip}
          contentContainerStyle={styles.horizontalRow}
        />

        {/* Active Advanced Filter Chips */}
        {activeFilterBadgeCount > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalRow}
          >
            {filters.sort !== 'newest' ? (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() => setFilters((prev) => ({ ...prev, sort: 'newest' }))}
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>
                  Sắp xếp: {SORT_LABELS[filters.sort]}
                </Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}

            {filters.statuses.map((st) => (
              <TouchableOpacity
                key={st}
                style={styles.activeChip}
                onPress={() =>
                  setFilters((prev) => ({
                    ...prev,
                    statuses: prev.statuses.filter((item) => item !== st),
                  }))
                }
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>{STATUS_LABELS[st]}</Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ))}

            {filters.condition ? (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() =>
                  setFilters((prev) => ({
                    ...prev,
                    condition: undefined as ProductCondition | undefined,
                  }))
                }
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>
                  {getConditionLabel(filters.condition)}
                </Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}

            {filters.hasAppraisal === true ? (
              <TouchableOpacity
                style={styles.activeChip}
                onPress={() =>
                  setFilters((prev) => ({ ...prev, hasAppraisal: undefined }))
                }
                activeOpacity={0.8}
              >
                <Text style={styles.activeChipText}>Có biên bản thẩm định</Text>
                <X size={13} color={colors.onPrimaryContainer} strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        ) : null}

        {!isLoading && !isError ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>
              <Text style={styles.summaryCount}>{total}</Text> sản phẩm
            </Text>
            {hasAnyActiveFilter ? (
              <TouchableOpacity onPress={handleResetFilters} activeOpacity={0.75}>
                <Text style={styles.resetFilterText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Product Grid Area */}
      {isLoading && items.length === 0 ? (
        <ProductGridSkeleton count={6} />
      ) : isError && items.length === 0 ? (
        <View style={styles.stateWrap}>
          <ErrorState
            title="Không thể tải sản phẩm"
            message={error?.message}
            onRetry={handleRefresh}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          numColumns={2}
          keyExtractor={(item) => item.id}
          renderItem={renderProductCard}
          columnWrapperStyle={styles.columnWrapper}
          ItemSeparatorComponent={() => <View style={styles.rowSeparator} />}
          contentContainerStyle={styles.gridContent}
          ListEmptyComponent={
            <EmptyState
              icon={<PackageSearch size={24} color={colors.muted} strokeWidth={1.6} />}
              title={
                hasAnyActiveFilter
                  ? 'Không tìm thấy sản phẩm phù hợp'
                  : 'Chưa có sản phẩm nào'
              }
              description={
                hasAnyActiveFilter
                  ? 'Thử thay đổi từ khóa, danh mục hoặc điều kiện lọc.'
                  : 'Các sản phẩm sẵn sàng đấu giá sẽ hiển thị tại đây.'
              }
              actionLabel={hasAnyActiveFilter ? 'Xóa bộ lọc' : 'Tải lại'}
              onAction={hasAnyActiveFilter ? handleResetFilters : handleRefresh}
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

      <ProductFilterModal
        visible={filterModalVisible}
        categories={categories}
        values={filters}
        onClose={() => setFilterModalVisible(false)}
        onApply={setFilters}
      />
    </View>
  );
}

export default function ExploreScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Khám phá sản phẩm">
      <ExploreScreenContent />
    </ErrorBoundary>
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
  clearSearchBtn: {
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
  sellerBanner: {
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sellerBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sellerBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.onPrimaryContainer,
  },
  sellerBannerName: {
    fontFamily: fontFamily.sansBold,
  },
  sellerBannerClose: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizontalRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  categoryChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryChipText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  categoryChipTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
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
  resetFilterText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.primary,
  },
  stateWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  gridContent: {
    padding: spacing.lg,
    flexGrow: 1,
  },
  columnWrapper: {
    gap: spacing.md,
  },
  rowSeparator: {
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
});
