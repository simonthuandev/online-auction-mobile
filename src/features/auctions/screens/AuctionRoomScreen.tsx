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
  Trophy,
  Wifi,
} from 'lucide-react-native';
import type { ProductImage } from '../../../api/product.api';
import {
  EmptyState,
  ErrorBoundary,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '../../../components';
import { formatVnd } from '../../../lib/money';
import { formatLocalTime } from '../../../lib/time';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';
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
import { useAuctionSocket } from '../hooks/useAuctionSocket';
import {
  useAuctionBidsInfiniteQuery,
  useAuctionDetailQuery,
  usePlaceBidMutation,
} from '../hooks/useAuctions';
import { formatBidderDisplay, formatShortAuctionCode } from '../utils/auctionHelper';

function AuctionRoomSkeleton() {
  return (
    <View style={styles.skeletonWrap}>
      <Skeleton height={250} borderRadius={0} />
      <View style={styles.skeletonCard}>
        <Skeleton width="100%" height={20} />
        <Skeleton width="85%" height={22} />
        <Skeleton width="55%" height={30} />
        <Skeleton width="100%" height={40} />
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

  const currentUser = useAppSelector((state) => state.auth.user);
  const [priceFlash, setPriceFlash] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const auctionQuery = useAuctionDetailQuery(auctionId);
  const bidsQuery = useAuctionBidsInfiniteQuery(auctionId);
  const auction = auctionQuery.data;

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

  // Determine leading bidder from latest realtime event (if >= REST version) or auction.leadingBidderId / bids[0]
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

  const handleRefresh = useCallback(() => {
    void Promise.all([auctionQuery.refetch(), bidsQuery.refetch()]);
  }, [auctionQuery, bidsQuery]);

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

  // Missing auctionId or 404 Not Found
  if (!auctionId?.trim() || auctionQuery.error?.status === 404) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<Gavel size={24} color={colors.muted} strokeWidth={1.5} />}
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
          onRetry={handleRefresh}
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
            refreshing={auctionQuery.isRefetching || bidsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.vermilion}
            colors={[colors.vermilion]}
          />
        }
      >
        {/* Gallery with live status overlay */}
        <View style={styles.galleryContainer}>
          <ProductImageCarousel images={galleryImages} />
          <View style={styles.galleryBadgeOverlay}>
            {isActive ? (
              <View style={styles.livePill}>
                <View style={styles.liveWhiteDot} />
                <Text style={styles.livePillText}>Đang diễn ra</Text>
              </View>
            ) : (
              <StatusBadge domain="auction" value={auction.status} />
            )}
          </View>
        </View>

        {/* Price & Countdown Cockpit */}
        <View style={[styles.cockpitCard, priceFlash && styles.cockpitCardFlash]}>
          <View style={styles.countdownRow}>
            <View style={styles.countdownLabelRow}>
              <Clock
                size={15}
                color={isActive ? colors.vermilion : colors.muted}
                strokeWidth={1.5}
              />
              <Text style={styles.countdownLabel}>
                {isActive
                  ? 'Thời gian còn lại'
                  : isPending
                    ? 'Mở phiên sau'
                    : 'Trạng thái phiên'}
              </Text>
            </View>

            {isActive ? (
              <CountdownText
                targetIso={auction.endTime}
                spaced
                style={styles.countdownValue}
                onExpire={handleRefresh}
              />
            ) : isPending ? (
              <CountdownText
                targetIso={auction.startTime}
                spaced
                style={styles.countdownValuePending}
                onExpire={handleRefresh}
              />
            ) : (
              <StatusBadge domain="auction" value={auction.status} />
            )}
          </View>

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
                color={wonByCurrentUser ? colors.emerald : colors.muted}
                strokeWidth={1.5}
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
              <AlertTriangle size={16} color={colors.amber} strokeWidth={1.5} />
              <Text style={styles.statusBannerWarnText}>
                Phiên đấu giá bị hủy do không thể giữ sản phẩm hoặc xảy ra xung đột.
              </Text>
            </View>
          ) : null}

          {/* Price Breakdown Grid */}
          <View style={styles.breakdownGrid}>
            <View style={styles.breakdownCol}>
              <Text style={styles.breakdownLabel}>Giá khởi điểm</Text>
              <Text style={styles.breakdownValue} numberOfLines={1}>
                {formatVnd(auction.startingPrice)}
              </Text>
            </View>
            <View style={styles.breakdownCol}>
              <Text style={styles.breakdownLabel}>Bước giá tối thiểu</Text>
              <Text style={styles.breakdownValue} numberOfLines={1}>
                {formatVnd(auction.bidIncrement)}
              </Text>
            </View>
          </View>

          {/* Time & Realtime Sync Meta */}
          <View style={styles.metaFooter}>
            <Text style={styles.metaTimeText}>
              Kết thúc: {formatLocalTime(auction.endTime)}
            </Text>
            <View style={styles.socketPill}>
              <Wifi
                size={12}
                color={isSubscribed ? colors.emerald : colors.muted}
                strokeWidth={1.5}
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

        {/* Product Info Card (Real backend fields only) */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeaderRow}>
            <Text style={styles.infoHeading}>Thông tin vật phẩm</Text>
            {auction.productId ? (
              <TouchableOpacity
                style={styles.viewProductBtn}
                onPress={() =>
                  navigation.navigate('ProductDetail', { productId: auction.productId })
                }
                activeOpacity={0.75}
              >
                <Text style={styles.viewProductText}>Chi tiết</Text>
                <ChevronRight size={14} color={colors.vermilion} strokeWidth={1.5} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.specRow}>
            <Text style={styles.specLabel}>Danh mục</Text>
            <Text style={styles.specValue} numberOfLines={1}>
              {categoryName}
            </Text>
          </View>

          {productQuery.data?.condition ? (
            <View style={[styles.specRow, styles.specRowBorder]}>
              <Text style={styles.specLabel}>Tình trạng</Text>
              <Text style={styles.specValue}>
                {getConditionLabel(productQuery.data.condition)}
              </Text>
            </View>
          ) : null}

          <View style={[styles.specRow, styles.specRowBorder]}>
            <Text style={styles.specLabel}>Mã sản phẩm</Text>
            <Text style={styles.monoValue}>
              {formatShortProductId(auction.productId)}
            </Text>
          </View>

          <View style={[styles.specRow, styles.specRowBorder]}>
            <Text style={styles.specLabel}>Thời gian bắt đầu</Text>
            <Text style={styles.specValue}>{formatLocalTime(auction.startTime)}</Text>
          </View>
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
        onSubmitBid={handleSubmitBid}
        onRequireLogin={handleRequireLogin}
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
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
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
    backgroundColor: colors.vermilion,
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
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cockpitCardFlash: {
    borderColor: colors.vermilion,
    borderWidth: 2,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    gap: spacing.sm,
  },
  countdownLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countdownLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  countdownValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.vermilion,
    fontVariant: ['tabular-nums'],
  },
  countdownValuePending: {
    fontFamily: fontFamily.monoBold,
    fontSize: 15,
    color: colors.amber,
    fontVariant: ['tabular-nums'],
  },
  productTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    lineHeight: 22,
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
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  currentPrice: {
    ...typography.priceLarge,
    color: colors.vermilion,
  },
  currentPriceNeutral: {
    color: colors.ink,
  },
  leadingPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
    backgroundColor: colors.emerald,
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
    paddingVertical: spacing.sm,
  },
  statusBannerWin: {
    backgroundColor: colors.emeraldSoft,
  },
  statusBannerNeutral: {
    backgroundColor: colors.stone,
  },
  statusBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  statusBannerTextWin: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.emerald,
  },
  statusBannerWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  statusBannerWarnText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.amber,
  },
  breakdownGrid: {
    flexDirection: 'row',
    paddingTop: spacing.md,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    gap: spacing.md,
  },
  breakdownCol: {
    flex: 1,
    gap: 3,
  },
  breakdownLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  breakdownValue: {
    fontFamily: fontFamily.monoSemiBold,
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
    backgroundColor: colors.stone,
  },
  socketPillText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 11,
    color: colors.muted,
  },
  socketPillTextOnline: {
    color: colors.emerald,
  },
  infoCard: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  infoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  infoHeading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 14,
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
    fontSize: 12,
    color: colors.vermilion,
  },
  specRow: {
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  specRowBorder: {
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
  },
  specLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  specValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.ink,
  },
  monoValue: {
    ...typography.mono,
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 13,
    color: colors.ink,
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
    borderRadius: radius.md,
    gap: spacing.md,
  },
});
