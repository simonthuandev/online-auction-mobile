import React, { useCallback, useState } from 'react';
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
import { ChevronRight, Gavel, Package, Store } from 'lucide-react-native';
import type { Auction } from '../../../api/auction.api';
import type { Category, Product } from '../../../api/product.api';
import {
  AppImage,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '../../../components';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { AuctionCard } from '../../auctions/components/AuctionCard';
import { useCategoriesQuery } from '../../products/hooks/useProducts';
import {
  formatShortProductId,
  getConditionLabel,
  getPrimaryProductImage,
  resolveProductCategoryName,
} from '../../products/utils/productHelper';
import {
  useSellerAuctionsInfiniteQuery,
  useSellerProductsInfiniteQuery,
  type SellerAuctionStatusFilter,
  type SellerProductStatusFilter,
} from '../hooks/useSellerOverview';

type SellerTab = 'products' | 'auctions';

interface FilterChip<T extends string> {
  key: T;
  label: string;
}

const PRODUCT_STATUS_CHIPS: FilterChip<SellerProductStatusFilter>[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'DRAFT', label: 'Bản nháp' },
  { key: 'READY', label: 'Sẵn sàng' },
  { key: 'RESERVED', label: 'Đã giữ chỗ' },
  { key: 'IN_AUCTION', label: 'Đang đấu giá' },
  { key: 'SOLD', label: 'Đã bán' },
];

const AUCTION_STATUS_CHIPS: FilterChip<SellerAuctionStatusFilter>[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'INITIALIZING', label: 'Đang khởi tạo' },
  { key: 'PENDING', label: 'Sắp mở' },
  { key: 'ACTIVE', label: 'Đang diễn ra' },
  { key: 'ENDED', label: 'Đã kết thúc' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

function SellerSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <Skeleton width={80} height={80} borderRadius={radius.md} />
          <View style={styles.skeletonBody}>
            <Skeleton width="55%" height={18} borderRadius={radius.sm} />
            <Skeleton width="90%" height={16} />
            <Skeleton width="65%" height={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

interface SellerProductRowProps {
  product: Product;
  categoryMap: Record<string, Category>;
  onPress: (product: Product) => void;
}

function SellerProductRow({ product, categoryMap, onPress }: SellerProductRowProps) {
  const imageUri = getPrimaryProductImage(product);
  const categoryName = resolveProductCategoryName(product, categoryMap);
  const conditionLabel = getConditionLabel(product?.condition);

  return (
    <TouchableOpacity
      style={styles.productCard}
      onPress={() => onPress(product)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={product?.title ?? 'Sản phẩm'}
    >
      <View style={styles.productThumbWrap}>
        <AppImage
          key={imageUri ?? `seller-prod-${product?.id ?? 'none'}`}
          uri={imageUri}
          style={styles.productThumb}
          placeholderIconSize={22}
        />
      </View>

      <View style={styles.productBody}>
        <View style={styles.productTopRow}>
          <StatusBadge domain="product" value={product?.status} />
          <Text style={styles.productCode} numberOfLines={1}>
            {formatShortProductId(product?.id)}
          </Text>
        </View>

        <Text style={styles.productTitle} numberOfLines={2}>
          {product?.title ?? 'Chưa có tiêu đề'}
        </Text>

        <View style={styles.productMetaRow}>
          <Text style={styles.productMetaText} numberOfLines={1}>
            {categoryName} · {conditionLabel}
          </Text>
          <ChevronRight size={16} color={colors.muted} strokeWidth={1.5} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function StatusChipBar<T extends string>({
  chips,
  selected,
  onSelect,
}: {
  chips: FilterChip<T>[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
    >
      {chips.map((chip) => {
        const isActive = selected === chip.key;
        return (
          <TouchableOpacity
            key={chip.key}
            style={[styles.chip, isActive && styles.chipActive]}
            onPress={() => onSelect(chip.key)}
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
  );
}

function SellerOverviewScreenContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const isSeller = isAuthenticated && user?.role === 'SELLER';

  const [activeTab, setActiveTab] = useState<SellerTab>('products');
  const [productStatus, setProductStatus] = useState<SellerProductStatusFilter>('ALL');
  const [auctionStatus, setAuctionStatus] = useState<SellerAuctionStatusFilter>('ALL');
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const { categoryMap } = useCategoriesQuery();

  const productsQuery = useSellerProductsInfiniteQuery(
    productStatus,
    isSeller && activeTab === 'products'
  );
  const auctionsQuery = useSellerAuctionsInfiniteQuery(
    auctionStatus,
    isSeller && activeTab === 'auctions'
  );

  const { refetch: refetchProducts } = productsQuery;
  const { refetch: refetchAuctions } = auctionsQuery;

  useFocusEffect(
    useCallback(() => {
      if (!isSeller) return;
      if (activeTab === 'products') {
        void refetchProducts();
      } else {
        void refetchAuctions();
      }
    }, [activeTab, isSeller, refetchAuctions, refetchProducts])
  );

  const handleRefresh = useCallback(() => {
    if (!isSeller) return;
    setIsManualRefreshing(true);
    const task =
      activeTab === 'products' ? refetchProducts() : refetchAuctions();
    void task.finally(() => {
      setIsManualRefreshing(false);
    });
  }, [activeTab, isSeller, refetchAuctions, refetchProducts]);

  const handlePressProduct = useCallback(
    (product: Product) => {
      if (!product?.id) return;
      navigation.navigate('ProductDetail', { productId: product.id });
    },
    [navigation]
  );

  const handlePressAuction = useCallback(
    (auction: Auction) => {
      if (!auction?.id) return;
      navigation.navigate('AuctionRoom', { auctionId: auction.id });
    },
    [navigation]
  );

  const renderProductItem = useCallback(
    ({ item }: { item: Product }) => (
      <SellerProductRow
        product={item}
        categoryMap={categoryMap}
        onPress={handlePressProduct}
      />
    ),
    [categoryMap, handlePressProduct]
  );

  const renderAuctionItem = useCallback(
    ({ item }: { item: Auction }) => (
      <AuctionCard
        auction={item}
        onPress={handlePressAuction}
        onCountdownExpire={handleRefresh}
      />
    ),
    [handlePressAuction, handleRefresh]
  );

  if (!isSeller) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<Store size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Chỉ dành cho Người bán"
          description="Tài khoản của bạn hiện không có quyền truy cập Kênh người bán."
          actionLabel="Quay lại"
          onAction={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('MainTabs', { screen: 'Profile' });
            }
          }}
        />
      </View>
    );
  }

  const isProductsTab = activeTab === 'products';
  const activeQuery = isProductsTab ? productsQuery : auctionsQuery;

  const handleEndReached = () => {
    if (activeQuery.hasNextPage && !activeQuery.isFetchingNextPage) {
      void activeQuery.fetchNextPage();
    }
  };

  const renderFooter = () => {
    if (!activeQuery.isFetchingNextPage) {
      return <View style={styles.footerSpacer} />;
    }
    return (
      <View style={styles.footerLoading}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.footerLoadingText}>
          {isProductsTab ? 'Đang tải thêm sản phẩm...' : 'Đang tải thêm phiên đấu giá...'}
        </Text>
      </View>
    );
  };

  const refreshControl = (
    <RefreshControl
      refreshing={isManualRefreshing}
      onRefresh={handleRefresh}
      tintColor={colors.primary}
      colors={[colors.primary]}
    />
  );

  return (
    <View style={styles.container}>
      {/* Segmented Tab Bar & Status Filter Chips */}
      <View style={styles.filterPanel}>
        <View style={styles.tabBar} accessibilityRole="tablist">
          <TouchableOpacity
            style={[styles.tabButton, isProductsTab && styles.tabButtonActive]}
            onPress={() => setActiveTab('products')}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected: isProductsTab }}
          >
            <Package
              size={15}
              color={isProductsTab ? colors.primary : colors.muted}
              strokeWidth={1.8}
            />
            <Text
              style={[styles.tabLabel, isProductsTab && styles.tabLabelActive]}
              numberOfLines={1}
            >
              Sản phẩm của tôi
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, !isProductsTab && styles.tabButtonActive]}
            onPress={() => setActiveTab('auctions')}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected: !isProductsTab }}
          >
            <Gavel
              size={15}
              color={!isProductsTab ? colors.primary : colors.muted}
              strokeWidth={1.8}
            />
            <Text
              style={[styles.tabLabel, !isProductsTab && styles.tabLabelActive]}
              numberOfLines={1}
            >
              Phiên đấu giá của tôi
            </Text>
          </TouchableOpacity>
        </View>

        {isProductsTab ? (
          <StatusChipBar
            chips={PRODUCT_STATUS_CHIPS}
            selected={productStatus}
            onSelect={setProductStatus}
          />
        ) : (
          <StatusChipBar
            chips={AUCTION_STATUS_CHIPS}
            selected={auctionStatus}
            onSelect={setAuctionStatus}
          />
        )}

        {!activeQuery.isLoading && !activeQuery.isError ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>
              <Text style={styles.summaryCount}>{activeQuery.total}</Text>{' '}
              {isProductsTab ? 'sản phẩm' : 'phiên đấu giá'}
            </Text>
            <Text style={styles.readOnlyCaption}>Tạo/sửa trên cổng Web</Text>
          </View>
        ) : null}
      </View>

      {/* Content Area */}
      {activeQuery.isLoading && activeQuery.items.length === 0 ? (
        <SellerSkeletonList />
      ) : activeQuery.isError && activeQuery.items.length === 0 ? (
        <View style={styles.centerContainer}>
          <ErrorState
            title={
              isProductsTab
                ? 'Không thể tải sản phẩm của bạn'
                : 'Không thể tải phiên đấu giá của bạn'
            }
            message={activeQuery.error?.message}
            onRetry={handleRefresh}
          />
        </View>
      ) : isProductsTab ? (
        <FlatList<Product>
          data={productsQuery.items}
          keyExtractor={(item) => item.id}
          renderItem={renderProductItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<Package size={24} color={colors.muted} strokeWidth={1.5} />}
              title={
                productStatus === 'ALL'
                  ? 'Chưa có sản phẩm nào'
                  : 'Không có sản phẩm ở trạng thái này'
              }
              description={
                productStatus === 'ALL'
                  ? 'Các sản phẩm bạn tạo trên cổng Web sẽ hiển thị tại đây.'
                  : 'Thử chọn trạng thái khác hoặc kéo xuống để làm mới.'
              }
              actionLabel={productStatus === 'ALL' ? 'Làm mới' : 'Xem tất cả'}
              onAction={() => {
                if (productStatus === 'ALL') {
                  handleRefresh();
                } else {
                  setProductStatus('ALL');
                }
              }}
            />
          }
          ListFooterComponent={renderFooter}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <FlatList<Auction>
          data={auctionsQuery.items}
          keyExtractor={(item) => item.id}
          renderItem={renderAuctionItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<Gavel size={24} color={colors.muted} strokeWidth={1.5} />}
              title={
                auctionStatus === 'ALL'
                  ? 'Chưa có phiên đấu giá nào'
                  : 'Không có phiên đấu giá ở trạng thái này'
              }
              description={
                auctionStatus === 'ALL'
                  ? 'Các phiên đấu giá bạn mở bán sẽ hiển thị tại đây.'
                  : 'Thử chọn trạng thái khác hoặc kéo xuống để làm mới.'
              }
              actionLabel={auctionStatus === 'ALL' ? 'Làm mới' : 'Xem tất cả'}
              onAction={() => {
                if (auctionStatus === 'ALL') {
                  handleRefresh();
                } else {
                  setAuctionStatus('ALL');
                }
              }}
            />
          }
          ListFooterComponent={renderFooter}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

export default function SellerOverviewScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Kênh người bán">
      <SellerOverviewScreenContent />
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
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  tabButton: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.primaryContainer,
  },
  tabLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  tabLabelActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.primary,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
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
    fontSize: 12,
    color: colors.ink,
  },
  chipTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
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
  readOnlyCaption: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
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
  productCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
    alignItems: 'center',
  },
  productThumbWrap: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexShrink: 0,
  },
  productThumb: {
    width: '100%',
    height: '100%',
  },
  productBody: {
    flex: 1,
    gap: 6,
  },
  productTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  productCode: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 11,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  productTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  productMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  productMetaText: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
});
