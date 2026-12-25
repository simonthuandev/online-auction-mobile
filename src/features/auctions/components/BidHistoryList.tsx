import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Gavel } from 'lucide-react-native';
import type { Bid } from '../../../api/auction.api';
import { formatVnd } from '../../../lib/money';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatBidderDisplay, formatBidTimestamp } from '../utils/auctionHelper';

export interface BidHistoryListProps {
  bids: Bid[];
  totalBids: number;
  currentUserId?: string | null;
  currentUserName?: string | null;
  isLive?: boolean;
  isLoading?: boolean;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
}

export function BidHistoryList({
  bids,
  totalBids,
  currentUserId,
  currentUserName,
  isLive = false,
  isLoading = false,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
}: BidHistoryListProps) {
  const safeBids = Array.isArray(bids) ? bids : [];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Lịch sử trả giá ({totalBids})</Text>
        {isLive ? (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Trực tiếp</Text>
          </View>
        ) : null}
      </View>

      {isLoading && safeBids.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.emptySubtext}>Đang tải lịch sử trả giá...</Text>
        </View>
      ) : safeBids.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconBox}>
            <Gavel size={18} color={colors.primary} strokeWidth={1.7} />
          </View>
          <Text style={styles.emptyTitle}>Chưa có lượt đặt giá nào</Text>
          <Text style={styles.emptySubtext}>
            Hãy là người đầu tiên đặt giá cho phiên đấu giá này.
          </Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          {safeBids.map((bid, index) => {
            const isLeaderRow = index === 0;
            const isMine = Boolean(currentUserId && bid.bidderId === currentUserId);
            const bidderLabel = formatBidderDisplay(
              bid.bidderId,
              currentUserId,
              currentUserName
            );

            return (
              <View
                key={bid.id}
                style={[
                  styles.row,
                  isLeaderRow && styles.rowLeader,
                  index > 0 && styles.rowBorder,
                ]}
              >
                <View style={styles.leftCol}>
                  <Text
                    style={[
                      styles.bidderName,
                      isLeaderRow && styles.bidderNameLeader,
                      isMine && styles.bidderNameMine,
                    ]}
                    numberOfLines={1}
                  >
                    {bidderLabel}
                  </Text>
                  <Text style={styles.timeText}>{formatBidTimestamp(bid.createdAt)}</Text>
                </View>

                <View style={styles.rightCol}>
                  <Text
                    style={[
                      styles.amountText,
                      isLeaderRow && styles.amountTextLeader,
                      isMine && isLeaderRow && styles.amountTextMine,
                    ]}
                    numberOfLines={1}
                  >
                    {formatVnd(bid.amount)}
                  </Text>
                  {isLeaderRow ? (
                    <Text
                      style={[
                        styles.leaderTag,
                        isMine ? styles.leaderTagMine : styles.leaderTagDefault,
                      ]}
                    >
                      Dẫn đầu
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}

          {hasNextPage && onLoadMore ? (
            <TouchableOpacity
              style={styles.loadMoreBtn}
              onPress={onLoadMore}
              disabled={isFetchingNextPage}
              activeOpacity={0.85}
            >
              {isFetchingNextPage ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.loadMoreText}>Xem thêm lịch sử trả giá</Text>
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  heading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.ink,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.dangerStrong,
  },
  liveText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.dangerStrong,
  },
  loadingWrap: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyWrap: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 15,
    color: colors.ink,
  },
  emptySubtext: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  listWrap: {
    marginTop: spacing.xs,
  },
  row: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderRadius: radius.md,
  },
  rowLeader: {
    backgroundColor: colors.surfaceLow,
  },
  rowBorder: {
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
  },
  leftCol: {
    flex: 1,
    gap: 2,
  },
  bidderName: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
  bidderNameLeader: {
    fontFamily: fontFamily.sansSemiBold,
  },
  bidderNameMine: {
    color: colors.emeraldStrong,
  },
  timeText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  amountText: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  amountTextLeader: {
    fontFamily: fontFamily.monoBold,
    color: colors.primary,
  },
  amountTextMine: {
    color: colors.emeraldStrong,
  },
  leaderTag: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
  },
  leaderTagMine: {
    color: colors.emeraldStrong,
  },
  leaderTagDefault: {
    color: colors.primary,
  },
  loadMoreBtn: {
    marginTop: spacing.sm,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.primary,
  },
});

export default BidHistoryList;
