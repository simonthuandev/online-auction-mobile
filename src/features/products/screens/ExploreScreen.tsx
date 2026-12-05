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
import { useNavigation } from '@react-navigation/native';
import { PackageSearch, Search, X } from 'lucide-react-native';
import type { Category, Product, ProductStatus } from '../../../api/product.api';
import { EmptyState, ErrorBoundary, ErrorState } from '../../../components';
import type { AppNavigationProp } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/ProductGridSkeleton';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useCategoriesQuery, useProductsInfiniteQuery } from '../hooks/useProducts';

type StatusFilterOption = {
  key: ProductStatus | 'ALL';
  label: string;
};

const STATUS_FILTERS: StatusFilterOption[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'READY', label: 'Sẵn sàng' },
  { key: 'IN_AUCTION', label: 'Đang đấu giá' },
  { key: 'RESERVED', label: 'Đã giữ chỗ' },
  { key: 'SOLD', label: 'Đã bán' },
];

type CategoryChipItem = {
  id: string;
  name: string;
};

const ALL_CATEGORY_ITEM: CategoryChipItem = {
  id: 'ALL',
  name: 'Mọi danh mục',
};

function ExploreScreenContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const { width: windowWidth } = useWindowDimensions();

  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<ProductStatus | 'ALL'>('ALL');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  const categoriesQuery = useCategoriesQuery();
  const productsQuery = useProductsInfiniteQuery({
    categoryId: selectedCategoryId === 'ALL' ? undefined : selectedCategoryId,
    status: selectedStatus === 'ALL' ? undefined : selectedStatus,
    search: debouncedSearch,
  });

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
    refetch: refetchProducts,
  } = productsQuery;

  const {
    categories,
    categoryMap,
    refetch: refetchCategories,
  } = categoriesQuery;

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

  const hasActiveFilter =
    Boolean(debouncedSearch.trim()) ||
    selectedStatus !== 'ALL' ||
    selectedCategoryId !== 'ALL';

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setSelectedStatus('ALL');
    setSelectedCategoryId('ALL');
  }, []);

  const handleRefresh = useCallback(() => {
    void Promise.all([refetchProducts(), refetchCategories()]);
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
      const isActive = selectedCategoryId === item.id;
      return (
        <TouchableOpacity
          style={[styles.categoryChip, isActive && styles.categoryChipActive]}
          onPress={() => setSelectedCategoryId(item.id)}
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
    [selectedCategoryId]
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
        <ActivityIndicator size="small" color={colors.vermilion} />
        <Text style={styles.footerLoadingText}>Đang tải thêm sản phẩm...</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Fixed Search & Filter Bar (kept outside FlatList so keyboard focus persists) */}
      <View style={styles.filterPanel}>
        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search size={17} color={colors.muted} strokeWidth={1.5} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Tìm kiếm sản phẩm..."
            placeholderTextColor={colors.muted}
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
              <X size={16} color={colors.muted} strokeWidth={1.5} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Status Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalRow}
        >
          {STATUS_FILTERS.map((option) => {
            const isActive = selectedStatus === option.key;
            return (
              <TouchableOpacity
                key={option.key}
                style={[styles.statusChip, isActive && styles.statusChipActive]}
                onPress={() => setSelectedStatus(option.key)}
                activeOpacity={0.85}
                hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.statusChipText, isActive && styles.statusChipTextActive]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Category Filter Bar (FlatList horizontal from GET /api/categories) */}
        <FlatList
          data={categoryChipData}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          renderItem={renderCategoryChip}
          contentContainerStyle={styles.horizontalRow}
        />

        {!isLoading && !isError ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>
              <Text style={styles.summaryCount}>{total}</Text> sản phẩm
            </Text>
            {hasActiveFilter ? (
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
              icon={<PackageSearch size={24} color={colors.muted} strokeWidth={1.5} />}
              title={
                hasActiveFilter
                  ? 'Không tìm thấy sản phẩm phù hợp'
                  : 'Chưa có sản phẩm nào'
              }
              description={
                hasActiveFilter
                  ? 'Thử thay đổi từ khóa, danh mục hoặc trạng thái lọc.'
                  : 'Các sản phẩm sẵn sàng đấu giá sẽ hiển thị tại đây.'
              }
              actionLabel={hasActiveFilter ? 'Xóa bộ lọc' : 'Tải lại'}
              onAction={hasActiveFilter ? handleResetFilters : handleRefresh}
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
    backgroundColor: colors.canvas,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  searchBox: {
    marginHorizontal: spacing.lg,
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
  clearSearchBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizontalRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  statusChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  statusChipText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.ink,
  },
  statusChipTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
  },
  categoryChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipActive: {
    backgroundColor: colors.stone,
    borderColor: colors.ink,
  },
  categoryChipText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  categoryChipTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.ink,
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
    fontSize: 12,
    color: colors.muted,
  },
  summaryCount: {
    ...typography.mono,
    fontSize: 12,
    fontFamily: fontFamily.monoSemiBold,
    color: colors.ink,
  },
  resetFilterText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.vermilion,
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
