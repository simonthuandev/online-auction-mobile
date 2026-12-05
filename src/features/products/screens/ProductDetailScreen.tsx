import React, { useMemo } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { Gavel, PackageX } from 'lucide-react-native';
import {
  EmptyState,
  ErrorBoundary,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '../../../components';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { ProductImageCarousel } from '../components/ProductImageCarousel';
import { useCategoriesQuery, useProductDetailQuery } from '../hooks/useProducts';
import {
  formatShortProductId,
  getConditionLabel,
  getOrderedProductImages,
  getProductStatusDescription,
  resolveProductCategoryName,
} from '../utils/productHelper';

function ProductDetailSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <Skeleton height={260} borderRadius={0} />
      <View style={styles.skeletonSection}>
        <View style={styles.skeletonBadgeRow}>
          <Skeleton width={88} height={22} borderRadius={radius.sm} />
          <Skeleton width={70} height={22} borderRadius={radius.sm} />
          <Skeleton width={84} height={22} borderRadius={radius.sm} />
        </View>
        <Skeleton width="90%" height={22} />
        <Skeleton width="65%" height={20} />
      </View>
      <View style={styles.skeletonCard}>
        <Skeleton width="45%" height={18} />
        <Skeleton width="100%" height={16} />
        <Skeleton width="100%" height={16} />
        <Skeleton width="100%" height={16} />
        <Skeleton width="85%" height={48} />
      </View>
    </View>
  );
}

function ProductDetailScreenContent() {
  const route = useRoute<RouteProp<RootStackParamList, 'ProductDetail'>>();
  const navigation = useNavigation<AppNavigationProp>();
  const productId = route.params?.productId;

  const {
    data: product,
    isLoading,
    isError,
    error,
    isRefetching,
    refetch,
  } = useProductDetailQuery(productId);
  const { categoryMap } = useCategoriesQuery();

  const orderedImages = useMemo(() => getOrderedProductImages(product), [product]);
  const categoryName = useMemo(
    () => resolveProductCategoryName(product, categoryMap),
    [categoryMap, product]
  );

  // Missing productId or 404 Not Found
  if (!productId?.trim() || error?.status === 404) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<PackageX size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Không tìm thấy sản phẩm"
          description="Sản phẩm này không tồn tại hoặc đã bị gỡ khỏi hệ thống."
          actionLabel="Quay lại"
          onAction={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('MainTabs', { screen: 'Explore' });
            }
          }}
        />
      </View>
    );
  }

  // Loading state
  if (isLoading && !product) {
    return (
      <View style={styles.container}>
        <ProductDetailSkeleton />
      </View>
    );
  }

  // Error / Offline state
  if (isError && !product) {
    return (
      <View style={styles.centerContainer}>
        <ErrorState
          title="Không thể tải chi tiết sản phẩm"
          message={error?.message}
          onRetry={() => {
            void refetch();
          }}
        />
      </View>
    );
  }

  const descriptionText = product?.description?.trim()
    ? product.description.trim()
    : 'Chưa có mô tả chi tiết cho sản phẩm này.';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={colors.vermilion}
            colors={[colors.vermilion]}
          />
        }
      >
        {/* Swipeable Image Gallery */}
        <ProductImageCarousel images={orderedImages} />

        {/* Title & Status Badges */}
        <View style={styles.titleSection}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryTag}>
              <Text style={styles.categoryTagText} numberOfLines={1}>
                {categoryName}
              </Text>
            </View>
            <StatusBadge domain="condition" value={product?.condition} />
            <StatusBadge domain="product" value={product?.status} />
          </View>

          <Text style={styles.title}>{product?.title ?? 'Chưa có tiêu đề'}</Text>
        </View>

        {/* Product Specifications & Description Card */}
        <View style={styles.detailCard}>
          <Text style={styles.cardHeading}>Thông tin sản phẩm</Text>

          <View style={styles.specTable}>
            <View style={styles.specRow}>
              <Text style={styles.specLabel}>Danh mục</Text>
              <Text style={styles.specValue} numberOfLines={1}>
                {categoryName}
              </Text>
            </View>

            <View style={styles.specRow}>
              <Text style={styles.specLabel}>Tình trạng</Text>
              <Text style={styles.specValue}>
                {getConditionLabel(product?.condition)}
              </Text>
            </View>

            <View style={styles.specRow}>
              <Text style={styles.specLabel}>Trạng thái</Text>
              <StatusBadge domain="product" value={product?.status} />
            </View>

            <View style={styles.specRow}>
              <Text style={styles.specLabel}>Mã sản phẩm</Text>
              <Text style={styles.monoValue}>{formatShortProductId(product?.id)}</Text>
            </View>
          </View>

          <View style={styles.descriptionBlock}>
            <Text style={styles.descriptionTitle}>Mô tả chi tiết</Text>
            <Text style={styles.descriptionBody}>{descriptionText}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      <SafeAreaView style={styles.bottomBarSafe} edges={['bottom']}>
        <View style={styles.bottomBar}>
          <View style={styles.bottomStatusCol}>
            <StatusBadge domain="product" value={product?.status} />
            <Text style={styles.bottomSubtitle} numberOfLines={1}>
              {getProductStatusDescription(product?.status)}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => navigation.navigate('MainTabs', { screen: 'Auctions' })}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Gavel size={16} color={colors.white} strokeWidth={1.5} />
            <Text style={styles.ctaButtonText}>Xem phiên đấu giá</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

export default function ProductDetailScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Chi tiết sản phẩm">
      <ProductDetailScreenContent />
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
    paddingBottom: spacing.xxl,
  },
  titleSection: {
    backgroundColor: colors.surface,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    padding: spacing.lg,
    gap: spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  categoryTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.stone,
  },
  categoryTagText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.ink,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  detailCard: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  cardHeading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.ink,
    paddingBottom: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  specTable: {
    marginTop: spacing.xs,
  },
  specRow: {
    paddingVertical: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  specLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.muted,
  },
  specValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  monoValue: {
    ...typography.mono,
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  descriptionBlock: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  descriptionTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  descriptionBody: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.muted,
  },
  bottomBarSafe: {
    backgroundColor: colors.surface,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.ink,
  },
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  bottomStatusCol: {
    flex: 1,
    gap: 4,
  },
  bottomSubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  ctaButton: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.vermilion,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  ctaButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
  skeletonWrap: {
    flex: 1,
  },
  skeletonSection: {
    backgroundColor: colors.surface,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    padding: spacing.lg,
    gap: spacing.md,
  },
  skeletonBadgeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  skeletonCard: {
    margin: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    gap: spacing.md,
  },
});
