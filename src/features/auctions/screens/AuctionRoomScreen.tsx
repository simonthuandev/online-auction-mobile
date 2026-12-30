import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Gavel,
  ShieldCheck,
  Trophy,
  Wifi,
} from 'lucide-react-native';
import type { ProductImage } from '../../../api/product.api';
import {
  EmptyState,
  ErrorBoundary,
  ErrorState,
  MarkdownText,
  SellerInfoCard,
  Skeleton,
  StatusBadge,
} from '../../../components';
import { formatVnd, isPositiveVnd } from '../../../lib/money';
import { formatLocalTime } from '../../../lib/time';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
import { AppraisalViewerCard } from '../../products/components/AppraisalViewerCard';
import { ProductImageCarousel } from '../../products/components/ProductImageCarousel';
import { useCategoriesQuery, useProductDetailQuery } from '../../products/hooks/useProducts';
import {
  formatShortProductId,
  getConditionLabel,
  getOrderedProductImages,
  resolveProductCategoryName,
} from '../../products/utils/productHelper';
import { BidBar } from '../components/BidBar';
import { BidHistoryList } from '../components/BidHistoryList';
import { CountdownText } from '../components/CountdownText';
import { DepositGateBanner } from '../components/DepositGateBanner';
import { DepositPayModal } from '../components/DepositPayModal';
import { useAuctionSocket } from '../hooks/useAuctionSocket';
import {
  useAuctionBidsInfiniteQuery,
  useAuctionDepositStatusQuery,
  useAuctionDetailQuery,
  usePlaceBidMutation,
} from '../hooks/useAuctions';
import { formatBidderDisplay, formatShortAuctionCode } from '../utils/auctionHelper';
import {
  computeDepositAmount,
  computeDepositRateBps,
  formatSecondsLabel,
} from '../utils/depositHelper';

const MAX_ROOM_SPECS = 4;

function AuctionRoomSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <Skeleton height={250} borderRadius={0} />
      <View style={styles.skeletonCard}>
        <Skeleton width="100%" height={24} />
        <Skeleton width="85%" height={22} />
        <Skeleton width="55%" height={34} />
        <Skeleton width="100%" height={48} />
      </View>
      <View style={styles.skeletonCard}>
        <Skeleton width="45%" height={18} />
        <Skeleton width="100%" height={44} />
        <Skeleton width="100%" height={44} />
      </View>
    </View>
  );
}

function AuctionRoomScreenContent() {
  const route = useRoute<RouteProp<RootStackParamList, 'AuctionRoom'>>();
  const navigation = useNavigation<AppNavigationProp>();
  const auctionId = route.params?.auctionId;

  const { isAuthenticated, user: currentUser } = useAppSelector((state) => state.auth);
  const [priceFlash, setPriceFlash] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const auctionQuery = useAuctionDetailQuery(auctionId);
  const bidsQuery = useAuctionBidsInfiniteQuery(auctionId);
  const auction = auctionQuery.data;

  const requiresDepositFromAuction = Boolean(
    (auction?.depositRateBps ?? 0) > 0 || isPositiveVnd(auction?.depositAmount ?? '0')
  );
  const depositStatusQuery = useAuctionDepositStatusQuery(
    auctionId,
    Boolean(isAuthenticated && requiresDepositFromAuction)
  );
  const { refetch: refetchDepositStatus } = depositStatusQuery;

  const { refetch: refetchAuction } = auctionQuery;
  const { refetch: refetchBids } = bidsQuery;

  const productQuery = useProductDetailQuery(auction?.productId);
  const { categoryMap } = useCategoriesQuery();
  const placeBidMutation = usePlaceBidMutation(auctionId ?? '');

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Text style={styles.headerCode}>{formatShortAuctionCode(auctionId)}</Text>
      ),
    });
  }, [auctionId, navigation]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const triggerPriceFlash = useCallback(() => {
    setPriceFlash(true);
    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = setTimeout(() => {
      setPriceFlash(false);
    }, 350);
  }, []);

  const restLeaderId = auction?.leadingBidderId ?? bidsQuery.bids[0]?.bidderId ?? null;

  const { isSubscribed, realtimeLeader } = useAuctionSocket({
    auctionId,
    currentVersion: auction?.version ?? 0,
    currentLeaderId: restLeaderId,
    onPriceUpdated: triggerPriceFlash,
  });

  const leadingBidderId = useMemo(() => {
    if (realtimeLeader && realtimeLeader.version >= (auction?.version ?? 0)) {
      return realtimeLeader.bidderId;
    }
    return restLeaderId;
  }, [auction?.version, realtimeLeader, restLeaderId]);

  const isLeading = Boolean(
    currentUser?.id && leadingBidderId && leadingBidderId === currentUser.id
  );

  const hasBids =
    bidsQuery.totalBids > 0 ||
    bidsQuery.bids.length > 0 ||
    Boolean(auction?.leadingBidderId) ||
    Boolean(realtimeLeader);

  const productThumbnail = auction?.productThumbnail ?? null;

  const galleryImages = useMemo<ProductImage[]>(() => {
    const productImages = getOrderedProductImages(productQuery.data);
    if (productImages.length > 0) {
      return productImages;
    }
    if (productThumbnail?.trim()) {
      return [{ url: productThumbnail.trim(), isPrimary: true }];
    }
    return [];
  }, [productQuery.data, productThumbnail]);

  const categoryName = useMemo(
    () => resolveProductCategoryName(productQuery.data, categoryMap),
    [categoryMap, productQuery.data]
  );

  const productSpecs = useMemo(
    () =>
      Array.isArray(productQuery.data?.specifications)
        ? productQuery.data.specifications
        : [],
    [productQuery.data]
  );
  const visibleSpecs = productSpecs.slice(0, MAX_ROOM_SPECS);
  const remainingSpecsCount = Math.max(0, productSpecs.length - MAX_ROOM_SPECS);

  const handleManualRefresh = useCallback(() => {
    setIsManualRefreshing(true);
    void Promise.all([
      refetchAuction(),
      refetchBids(),
      ...(isAuthenticated && requiresDepositFromAuction ? [refetchDepositStatus()] : []),
    ]).finally(() => {
      setIsManualRefreshing(false);
    });
  }, [
    isAuthenticated,
    refetchAuction,
    refetchBids,
    refetchDepositStatus,
    requiresDepositFromAuction,
  ]);

  const handleAutoRefresh = useCallback(() => {
    void Promise.all([refetchAuction(), refetchBids()]);
  }, [refetchAuction, refetchBids]);

  const handleSubmitBid = useCallback(
    async (amount: string, idempotencyKey: string) => {
      await placeBidMutation.mutateAsync({ amount, idempotencyKey });
      triggerPriceFlash();
    },
    [placeBidMutation, triggerPriceFlash]
  );

  const handleRequireLogin = useCallback(() => {
    navigation.navigate('Auth', { screen: 'Login' });
  }, [navigation]);

  const handleViewStore = useCallback(
    (sellerId: string, sellerName: string) => {
      navigation.navigate('MainTabs', {
        screen: 'Explore',
        params: { sellerId, sellerName },
      });
    },
    [navigation]
  );

  const auctionProductId = auction?.productId;
  const handleGoToProduct = useCallback(() => {
    if (!auctionProductId) return;
    navigation.navigate('ProductDetail', { productId: auctionProductId });
  }, [auctionProductId, navigation]);

  // Missing auctionId or 404 Not Found
  if (!auctionId?.trim() || auctionQuery.error?.status === 404) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<Gavel size={24} color={colors.muted} strokeWidth={1.6} />}
          title="Không tìm thấy phiên đấu giá"
          description="Phiên đấu giá này không tồn tại hoặc đã bị gỡ khỏi hệ thống."
          actionLabel="Quay lại"
          onAction={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('MainTabs', { screen: 'Auctions' });
            }
          }}
        />
      </View>
    );
  }

  // Initial loading skeleton
  if (auctionQuery.isLoading && !auction) {
    return (
      <View style={styles.container}>
        <AuctionRoomSkeleton />
      </View>
    );
  }

  // Initial error state
  if (auctionQuery.isError && !auction) {
    return (
      <View style={styles.centerContainer}>
        <ErrorState
          title="Không thể tải phòng đấu giá"
          message={auctionQuery.error?.message}
          onRetry={handleManualRefresh}
        />
      </View>
    );
  }

  if (!auction) {
    return null;
  }

  const isActive = auction.status === 'ACTIVE';
  const isPending = auction.status === 'PENDING';
  const isEnded = auction.status === 'ENDED';
  const isCancelled = auction.status === 'CANCELLED';

  const displayPrice = isEnded
    ? auction.finalPrice ?? auction.currentPrice ?? auction.startingPrice
    : auction.currentPrice ?? auction.startingPrice;

  const wonByCurrentUser = Boolean(
    isEnded && currentUser?.id && auction.winnerId === currentUser.id
  );

  const depositRequired = Boolean(
    depositStatusQuery.data?.depositRequired ?? requiresDepositFromAuction
  );
  const effectiveDepositBps =
    depositStatusQuery.data?.depositRateBps ??
    auction.depositRateBps ??
    computeDepositRateBps(auction.startingPrice);
  const effectiveDepositAmount =
    depositStatusQuery.data?.depositAmount ??
    auction.depositAmount ??
    computeDepositAmount(auction.startingPrice, effectiveDepositBps);
  const rawDepositStatus = depositStatusQuery.data?.depositStatus ?? null;
  const hasDeposit =
    rawDepositStatus === 'HELD' ||
    (Boolean(depositStatusQuery.data?.hasDeposit) && !rawDepositStatus);
  const isSellerOrAdmin = Boolean(
    currentUser?.role === 'ADMIN' || (currentUser?.id && auction.sellerId === currentUser.id)
  );
  const canDeposit =
    depositRequired &&
    !hasDeposit &&
    !isSellerOrAdmin &&
    (isPending || isActive);

  const softCloseWindow = auction.softCloseWindowSeconds ?? 0;
  const softCloseExtend =
    (auction.softCloseExtendSeconds ?? 0) > 0
      ? (auction.softCloseExtendSeconds ?? 0)
      : softCloseWindow;
  const extensionCount = auction.extensionCount ?? 0;
  const maxExtensions = auction.maxExtensions ?? 10;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isManualRefreshing}
            onRefresh={handleManualRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Gallery with opaque solid status overlay */}
        <View style={styles.galleryContainer}>
          <ProductImageCarousel images={galleryImages} />
          <View style={styles.galleryBadgeOverlay}>
            {isActive ? (
              <View style={styles.livePill}>
                <View style={styles.liveWhiteDot} />
                <Text style={styles.livePillText}>Đang diễn ra</Text>
              </View>
            ) : (
              <StatusBadge domain="auction" value={auction.status} variant="solid" />
            )}
          </View>
        </View>

        {/* Price & Countdown Cockpit */}
        <View style={[styles.cockpitCard, priceFlash && styles.cockpitCardFlash]}>
          {isActive || isPending ? (
            <View style={styles.countdownBlock}>
              <View style={styles.countdownLabelRow}>
                <Clock
                  size={15}
                  color={isActive ? colors.dangerStrong : colors.amberStrong}
                  strokeWidth={1.8}
                />
                <Text
                  style={[
                    styles.countdownLabel,
                    isActive
                      ? styles.countdownLabelActive
                      : styles.countdownLabelPending,
                  ]}
                >
                  {isActive ? 'Thời gian còn lại' : 'Mở phiên sau'}
                </Text>
              </View>

              <CountdownText
                targetIso={isActive ? auction.endTime : auction.startTime}
                variant="heroBlocks"
                onExpire={handleAutoRefresh}
              />
            </View>
          ) : (
            <View style={styles.countdownEndedRow}>
              <Text style={styles.countdownEndedLabel}>Trạng thái phiên</Text>
              <StatusBadge domain="auction" value={auction.status} />
            </View>
          )}

          <Text style={styles.productTitle}>
            {auction.productTitle ?? 'Sản phẩm đấu giá'}
          </Text>

          <View style={styles.priceHeadlineRow}>
            <View style={styles.priceBlock}>
              <Text style={styles.priceCaption}>
                {isEnded
                  ? 'Giá chốt cuối cùng'
                  : `Giá hiện tại (${bidsQuery.totalBids} lượt trả)`}
              </Text>
              <Text
                style={[styles.currentPrice, !isActive && styles.currentPriceNeutral]}
                numberOfLines={1}
              >
                {formatVnd(displayPrice)}
              </Text>
            </View>

            {isActive && isLeading ? (
              <View style={styles.leadingPill}>
                <Text style={styles.leadingPillText}>Bạn đang dẫn đầu</Text>
              </View>
            ) : null}
          </View>

          {/* ENDED result banner */}
          {isEnded ? (
            <View
              style={[
                styles.statusBanner,
                wonByCurrentUser ? styles.statusBannerWin : styles.statusBannerNeutral,
              ]}
            >
              <Trophy
                size={16}
                color={wonByCurrentUser ? colors.emeraldStrong : colors.muted}
                strokeWidth={1.8}
              />
              <Text
                style={[
                  styles.statusBannerText,
                  wonByCurrentUser && styles.statusBannerTextWin,
                ]}
              >
                {wonByCurrentUser
                  ? 'Chúc mừng! Bạn là người thắng phiên đấu giá này.'
                  : auction.winnerId
                    ? `Người thắng: ${formatBidderDisplay(
                        auction.winnerId,
                        currentUser?.id,
                        currentUser?.name
                      )}`
                    : 'Phiên kết thúc không có lượt đặt giá nào.'}
              </Text>
            </View>
          ) : null}

          {/* CANCELLED friendly notice */}
          {isCancelled ? (
            <View style={styles.statusBannerWarn}>
              <AlertTriangle size={16} color={colors.amberStrong} strokeWidth={1.8} />
              <Text style={styles.statusBannerWarnText}>
                Phiên đấu giá bị hủy do không thể giữ sản phẩm hoặc xảy ra xung đột.
              </Text>
            </View>
          ) : null}

          {/* Price Breakdown Grid */}
          <View style={styles.breakdownGrid}>
            <View style={styles.breakdownTile}>
              <Text style={styles.breakdownLabel}>Giá khởi điểm</Text>
              <Text style={styles.breakdownValue} numberOfLines={1}>
                {formatVnd(auction.startingPrice)}
              </Text>
            </View>
            <View style={styles.breakdownTile}>
              <Text style={styles.breakdownLabel}>Bước giá tối thiểu</Text>
              <Text style={styles.breakdownValue} numberOfLines={1}>
                {formatVnd(auction.bidIncrement)}
              </Text>
            </View>
          </View>

          {/* 4-Tier Deposit Gate Banner (PENDING & ACTIVE) */}
          {depositRequired ? (
            <DepositGateBanner
              depositRateBps={effectiveDepositBps}
              depositAmount={effectiveDepositAmount}
              hasDeposit={hasDeposit}
              depositStatus={depositStatusQuery.data?.depositStatus ?? null}
              canDeposit={canDeposit}
              isAuthenticated={isAuthenticated}
              onPressDeposit={() => setIsDepositModalOpen(true)}
              onRequireLogin={handleRequireLogin}
            />
          ) : null}

          {/* Anti-sniping Soft-Close Badge */}
          {softCloseWindow > 0 ? (
            <View style={styles.softClosePill}>
              <ShieldCheck size={15} color={colors.primary} strokeWidth={1.75} />
              <Text style={styles.softCloseText}>
                Chống bắn tỉa: tự gia hạn +{formatSecondsLabel(softCloseExtend)} khi có bid
                trong {formatSecondsLabel(softCloseWindow)} cuối • Đã gia hạn{' '}
                {extensionCount}/{maxExtensions} lần
              </Text>
            </View>
          ) : null}

          {/* Time & Realtime Sync Meta */}
          <View style={styles.metaFooter}>
            <Text style={styles.metaTimeText}>
              Kết thúc: {formatLocalTime(auction.endTime)}
            </Text>
            <View
              style={[
                styles.socketPill,
                isSubscribed && styles.socketPillOnline,
              ]}
            >
              <Wifi
                size={12}
                color={isSubscribed ? colors.emeraldStrong : colors.muted}
                strokeWidth={1.8}
              />
              <Text
                style={[
                  styles.socketPillText,
                  isSubscribed && styles.socketPillTextOnline,
                ]}
              >
                {isSubscribed ? 'Realtime' : 'Đang đồng bộ'}
              </Text>
            </View>
          </View>
        </View>

        {/* Seller Info Card */}
        {auction.sellerId ? (
          <View style={styles.sectionPad}>
            <SellerInfoCard
              sellerId={auction.sellerId}
              onViewStore={handleViewStore}
              compact
            />
          </View>
        ) : null}

        {/* Product Summary Card (compact description, up to 4 specs, optional appraisal preview) */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeaderRow}>
            <Text style={styles.infoHeading}>Thông tin vật phẩm</Text>
            {auction.productId ? (
              <TouchableOpacity
                style={styles.viewProductBtn}
                onPress={handleGoToProduct}
                activeOpacity={0.75}
              >
                <Text style={styles.viewProductText}>Xem chi tiết sản phẩm</Text>
                <ChevronRight size={14} color={colors.primary} strokeWidth={2} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.specTable}>
            <View style={styles.specRow}>
              <Text style={styles.specLabel}>Danh mục</Text>
              <Text style={styles.specValue} numberOfLines={1}>
                {categoryName}
              </Text>
            </View>

            {productQuery.data?.condition ? (
              <View style={[styles.specRow, styles.specRowAlt]}>
                <Text style={styles.specLabel}>Tình trạng</Text>
                <Text style={styles.specValue}>
                  {getConditionLabel(productQuery.data.condition)}
                </Text>
              </View>
            ) : null}

            <View style={styles.specRow}>
              <Text style={styles.specLabel}>Mã sản phẩm</Text>
              <Text style={styles.monoValue}>
                {formatShortProductId(auction.productId)}
              </Text>
            </View>

            <View style={[styles.specRow, styles.specRowAlt]}>
              <Text style={styles.specLabel}>Thời gian bắt đầu</Text>
              <Text style={styles.specValue}>{formatLocalTime(auction.startTime)}</Text>
            </View>
          </View>

          {/* Compact Markdown Description (3 lines max) */}
          <View style={styles.compactDescBlock}>
            <Text style={styles.subLabel}>Mô tả tóm tắt</Text>
            <MarkdownText
              content={productQuery.data?.description}
              compact
              maxLines={3}
            />
          </View>

          {/* Up to 4 Technical Specifications */}
          {visibleSpecs.length > 0 ? (
            <View style={styles.compactSpecsBlock}>
              <Text style={styles.subLabel}>Thông số nổi bật</Text>
              <View style={styles.specTable}>
                {visibleSpecs.map((spec, idx) => (
                  <View
                    key={`${spec.label}-${idx}`}
                    style={[styles.specRow, idx % 2 === 1 && styles.specRowAlt]}
                  >
                    <Text style={styles.specLabel} numberOfLines={1}>
                      {spec.label}
                    </Text>
                    <Text style={styles.specValue} numberOfLines={1}>
                      {spec.value}
                    </Text>
                  </View>
                ))}
              </View>
              {remainingSpecsCount > 0 ? (
                <TouchableOpacity
                  onPress={handleGoToProduct}
                  activeOpacity={0.75}
                >
                  <Text style={styles.moreSpecsLink}>
                    Xem thêm {remainingSpecsCount} thông số ở trang chi tiết...
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {/* Optional Compact Appraisal Preview */}
          <AppraisalViewerCard
            appraisal={productQuery.data?.appraisal}
            compact
            onPressDetail={handleGoToProduct}
          />
        </View>

        {/* Bid History Card */}
        <BidHistoryList
          bids={bidsQuery.bids}
          totalBids={bidsQuery.totalBids}
          currentUserId={currentUser?.id}
          currentUserName={currentUser?.name}
          isLive={isActive && isSubscribed}
          isLoading={bidsQuery.isLoading}
          hasNextPage={bidsQuery.hasNextPage}
          isFetchingNextPage={bidsQuery.isFetchingNextPage}
          onLoadMore={() => {
            void bidsQuery.fetchNextPage();
          }}
        />
      </ScrollView>

      {/* Sticky Bidding Bar */}
      <BidBar
        auction={auction}
        hasBids={hasBids}
        isLeading={isLeading}
        isSubmitting={placeBidMutation.isPending}
        requiresDeposit={depositRequired}
        hasDeposit={hasDeposit}
        depositAmount={effectiveDepositAmount}
        onOpenDepositModal={() => setIsDepositModalOpen(true)}
        onDepositRequiredError={() => setIsDepositModalOpen(true)}
        onSubmitBid={handleSubmitBid}
        onRequireLogin={handleRequireLogin}
      />

      <DepositPayModal
        visible={isDepositModalOpen}
        auctionId={auction.id}
        auctionTitle={auction.productTitle}
        depositRateBps={effectiveDepositBps}
        depositAmount={effectiveDepositAmount}
        onClose={() => setIsDepositModalOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

export default function AuctionRoomScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Phòng đấu giá">
      <AuctionRoomScreenContent />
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
  headerCode: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 12,
    color: colors.subtle,
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  sectionPad: {
    paddingHorizontal: spacing.lg,
  },
  galleryContainer: {
    position: 'relative',
  },
  galleryBadgeOverlay: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.dangerStrong,
  },
  liveWhiteDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.white,
  },
  livePillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.white,
  },
  cockpitCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cockpitCardFlash: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  countdownBlock: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  countdownLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countdownLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
  },
  countdownLabelActive: {
    color: colors.dangerStrong,
  },
  countdownLabelPending: {
    color: colors.amberStrong,
  },
  countdownEndedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  countdownEndedLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  productTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  priceHeadlineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  priceBlock: {
    gap: 2,
  },
  priceCaption: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  currentPrice: {
    ...typography.priceLarge,
    color: colors.primary,
  },
  currentPriceNeutral: {
    color: colors.ink,
  },
  leadingPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.emeraldStrong,
  },
  leadingPillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.white,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderWidth: layout.borderWidth,
  },
  statusBannerWin: {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emeraldBorder,
  },
  statusBannerNeutral: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.hairline,
  },
  statusBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  statusBannerTextWin: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.emeraldStrong,
  },
  statusBannerWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.amberSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.amberBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  statusBannerWarnText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.amberStrong,
  },
  breakdownGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  breakdownTile: {
    flex: 1,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 3,
  },
  breakdownLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  breakdownValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    gap: spacing.sm,
  },
  metaTimeText: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  socketPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
  },
  socketPillOnline: {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emeraldBorder,
  },
  socketPillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    color: colors.muted,
  },
  socketPillTextOnline: {
    color: colors.emeraldStrong,
  },
  infoCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  infoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  infoHeading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.ink,
  },
  viewProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
  },
  viewProductText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.primary,
  },
  specTable: {
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  specRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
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
    fontSize: 13,
    color: colors.muted,
  },
  specValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  monoValue: {
    ...typography.mono,
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  compactDescBlock: {
    gap: 4,
  },
  compactSpecsBlock: {
    gap: spacing.xs + 2,
  },
  subLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  moreSpecsLink: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.primary,
    marginTop: 2,
  },
  skeletonWrap: {
    flex: 1,
    gap: spacing.md,
  },
  skeletonCard: {
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    gap: spacing.md,
  },
  softClosePill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.primaryContainer,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  softCloseText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.onPrimaryContainer,
  },
});
