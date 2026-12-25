import React, { useCallback, useMemo, useState } from 'react';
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
import { Gavel, PackageX, ShieldCheck } from 'lucide-react-native';
import {
  EmptyState,
  ErrorBoundary,
  ErrorState,
  MarkdownText,
  SellerInfoCard,
  Skeleton,
  StatusBadge,
} from '../../../components';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { AppraisalViewerCard } from '../components/AppraisalViewerCard';
import { ProductImageCarousel } from '../components/ProductImageCarousel';
import { useCategoriesQuery, useProductDetailQuery } from '../hooks/useProducts';
import {
  formatShortProductId,
  getConditionLabel,
  getOrderedProductImages,
  getProductStatusDescription,
  resolveProductCategoryName,
} from '../utils/productHelper';

type DetailTab = 'details' | 'appraisal';

function ProductDetailSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <Skeleton height={260} borderRadius={0} />
      <View style={styles.skeletonSection}>
        <View style={styles.skeletonBadgeRow}>
          <Skeleton width={88} height={24} borderRadius={radius.full} />
          <Skeleton width={70} height={24} borderRadius={radius.full} />
          <Skeleton width={84} height={24} borderRadius={radius.full} />
        </View>
        <Skeleton width="90%" height={24} />
        <Skeleton width="65%" height={20} />
      </View>
      <View style={styles.skeletonCard}>
        <Skeleton width="45%" height={18} />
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

  const [activeTab, setActiveTab] = useState<DetailTab>('details');
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useProductDetailQuery(productId);
  const { categoryMap } = useCategoriesQuery();

  const orderedImages = useMemo(() => getOrderedProductImages(product), [product]);
  const categoryName = useMemo(
    () => resolveProductCategoryName(product, categoryMap),
    [categoryMap, product]
  );

  const specifications = useMemo(
    () => (Array.isArray(product?.specifications) ? product.specifications : []),
    [product]
  );
  const hasAppraisal = Boolean(product?.appraisal?.documentUrl?.trim());
  const effectiveTab: DetailTab = hasAppraisal ? activeTab : 'details';

  const handleRefresh = useCallback(() => {
    setIsManualRefreshing(true);
    void refetch().finally(() => {
      setIsManualRefreshing(false);
    });
  }, [refetch]);

  const handleViewStore = useCallback(
    (sellerId: string, sellerName: string) => {
      navigation.navigate('MainTabs', {
        screen: 'Explore',
        params: { sellerId, sellerName },
      });
    },
    [navigation]
  );

  // Missing productId or 404 Not Found
  if (!productId?.trim() || error?.status === 404) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<PackageX size={24} color={colors.muted} strokeWidth={1.6} />}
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
          onRetry={handleRefresh}
        />
      </View>
    );
  }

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
        {/* Swipeable Image Gallery with solid overlay badges */}
        <View style={styles.galleryWrap}>
          <ProductImageCarousel images={orderedImages} />
          <View style={styles.galleryBadgeLeft}>
            <StatusBadge domain="product" value={product?.status} variant="solid" />
          </View>
          {hasAppraisal ? (
            <View style={styles.galleryBadgeRight}>
              <ShieldCheck size={13} color={colors.white} strokeWidth={2.2} />
              <Text style={styles.galleryAppraisalText}>Đã thẩm định</Text>
            </View>
          ) : null}
        </View>

        {/* Title & Metadata Card */}
        <View style={styles.titleSection}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryTag}>
              <Text style={styles.categoryTagText} numberOfLines={1}>
                {categoryName}
              </Text>
            </View>
            <StatusBadge domain="condition" value={product?.condition} />
            <Text style={styles.codeBadge}>{formatShortProductId(product?.id)}</Text>
          </View>

          <Text style={styles.title}>{product?.title ?? 'Chưa có tiêu đề'}</Text>
        </View>

        {/* Public Seller Profile Card */}
        {product?.sellerId ? (
          <View style={styles.sectionWrap}>
            <SellerInfoCard
              sellerId={product.sellerId}
              onViewStore={handleViewStore}
            />
          </View>
        ) : null}

        {/* Description, Specs & Optional Appraisal Section */}
        <View style={styles.detailCard}>
          {hasAppraisal ? (
            <View style={styles.tabBar} accessibilityRole="tablist">
              <TouchableOpacity
                style={[
                  styles.tabBtn,
                  effectiveTab === 'details' && styles.tabBtnActive,
                ]}
                onPress={() => setActiveTab('details')}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: effectiveTab === 'details' }}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    effectiveTab === 'details' && styles.tabLabelActive,
                  ]}
                >
                  Mô tả & Thông số
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tabBtn,
                  effectiveTab === 'appraisal' && styles.tabBtnActive,
                ]}
                onPress={() => setActiveTab('appraisal')}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityState={{ selected: effectiveTab === 'appraisal' }}
              >
                <ShieldCheck
                  size={14}
                  color={
                    effectiveTab === 'appraisal'
                      ? colors.white
                      : colors.emeraldStrong
                  }
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    effectiveTab === 'appraisal' && styles.tabLabelActive,
                  ]}
                >
                  Biên bản thẩm định
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.cardHeading}>Thông tin & Mô tả chi tiết</Text>
          )}

          {effectiveTab === 'appraisal' && hasAppraisal ? (
            <View style={styles.appraisalWrap}>
              <AppraisalViewerCard appraisal={product?.appraisal} />
            </View>
          ) : (
            <>
              {/* Base Product Specs */}
              <View style={styles.specTable}>
                <View style={styles.specRow}>
                  <Text style={styles.specLabel}>Danh mục</Text>
                  <Text style={styles.specValue} numberOfLines={1}>
                    {categoryName}
                  </Text>
                </View>

                <View style={[styles.specRow, styles.specRowAlt]}>
                  <Text style={styles.specLabel}>Tình trạng</Text>
                  <Text style={styles.specValue}>
                    {getConditionLabel(product?.condition)}
                  </Text>
                </View>

                <View style={styles.specRow}>
                  <Text style={styles.specLabel}>Trạng thái</Text>
                  <StatusBadge domain="product" value={product?.status} />
                </View>

                <View style={[styles.specRow, styles.specRowAlt]}>
                  <Text style={styles.specLabel}>Mã sản phẩm</Text>
                  <Text style={styles.monoValue}>
                    {formatShortProductId(product?.id)}
                  </Text>
                </View>
              </View>

              {/* Dynamic Technical Specifications from DB */}
              {specifications.length > 0 ? (
                <View style={styles.techSpecsBlock}>
                  <Text style={styles.sectionSubheading}>Thông số chi tiết</Text>
                  <View style={styles.specTable}>
                    {specifications.map((spec, idx) => (
                      <View
                        key={`${spec.label}-${idx}`}
                        style={[styles.specRow, idx % 2 === 1 && styles.specRowAlt]}
                      >
                        <Text style={styles.specLabel}>{spec.label}</Text>
                        <Text style={styles.specValue}>{spec.value}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Rich Markdown Description */}
              <View style={styles.descriptionBlock}>
                <Text style={styles.sectionSubheading}>Mô tả chi tiết</Text>
                <MarkdownText content={product?.description} />
              </View>
            </>
          )}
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
            <Gavel size={16} color={colors.white} strokeWidth={1.8} />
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
    gap: spacing.md,
  },
  galleryWrap: {
    position: 'relative',
  },
  galleryBadgeLeft: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
  },
  galleryBadgeRight: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.emeraldStrong,
  },
  galleryAppraisalText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.white,
  },
  titleSection: {
    backgroundColor: colors.surface,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    padding: spacing.lg,
    gap: spacing.sm + 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  categoryTag: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
  },
  categoryTagText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.ink,
  },
  codeBadge: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    color: colors.subtle,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 20,
    lineHeight: 27,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  sectionWrap: {
    paddingHorizontal: spacing.lg,
  },
  detailCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 17,
    color: colors.ink,
    paddingBottom: spacing.sm,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.muted,
  },
  tabLabelActive: {
    color: colors.white,
  },
  appraisalWrap: {
    paddingTop: spacing.xs,
  },
  specTable: {
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  specRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  specRowAlt: {
    backgroundColor: colors.surfaceLow,
  },
  specLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.muted,
    flexShrink: 0,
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
  techSpecsBlock: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  descriptionBlock: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionSubheading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.ink,
  },
  bottomBarSafe: {
    backgroundColor: colors.surface,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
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
    backgroundColor: colors.primary,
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
    borderRadius: radius.lg,
    gap: spacing.md,
  },
});
