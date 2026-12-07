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
          <ActivityIndicator size="small" color={colors.vermilion} />
          <Text style={styles.emptySubtext}>Đang tải lịch sử trả giá...</Text>
        </View>
      ) : safeBids.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconBox}>
            <Gavel size={18} color={colors.muted} strokeWidth={1.5} />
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
                style={[styles.row, index > 0 && styles.rowBorder]}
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
                <ActivityIndicator size="small" color={colors.ink} />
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
    borderRadius: radius.md,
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
    fontSize: 14,
    color: colors.ink,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.vermilion,
  },
  liveText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.vermilion,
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
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.stone,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  emptySubtext: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
  },
  listWrap: {
    marginTop: spacing.xs,
  },
  row: {
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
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
    color: colors.emerald,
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
  },
  amountTextMine: {
    color: colors.emerald,
  },
  leaderTag: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
  },
  leaderTagMine: {
    color: colors.emerald,
  },
  leaderTagDefault: {
    color: colors.muted,
  },
  loadMoreBtn: {
    marginTop: spacing.sm,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
});

export default BidHistoryList;

