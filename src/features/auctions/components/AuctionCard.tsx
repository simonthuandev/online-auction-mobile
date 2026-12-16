import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import type { Auction } from '../../../api/auction.api';
import { AppImage, StatusBadge } from '../../../components';
import { formatVnd } from '../../../lib/money';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatShortAuctionCode } from '../utils/auctionHelper';
import { CountdownText } from './CountdownText';

export interface AuctionCardProps {
  auction: Auction;
  onPress: (auction: Auction) => void;
  onCountdownExpire?: () => void;
}

export function AuctionCard({ auction, onPress, onCountdownExpire }: AuctionCardProps) {
  const currentUser = useAppSelector((state) => state.auth.user);
  const isActive = auction?.status === 'ACTIVE';
  const isPending = auction?.status === 'PENDING';
  const isEnded = auction?.status === 'ENDED';
  const isLeading = Boolean(
    isActive && currentUser?.id && auction?.leadingBidderId === currentUser.id
  );

  const priceLabel = isEnded
    ? 'Giá chốt'
    : isPending
      ? 'Giá khởi điểm'
      : 'Giá hiện tại';

  const priceValue = isEnded
    ? auction?.finalPrice ?? auction?.currentPrice ?? auction?.startingPrice ?? '0'
    : isPending
      ? auction?.startingPrice ?? '0'
      : auction?.currentPrice ?? auction?.startingPrice ?? '0';

  const ctaLabel = isActive ? 'Vào phòng' : isPending ? 'Xem chi tiết' : 'Xem kết quả';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(auction)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={auction?.productTitle ?? 'Phiên đấu giá'}
    >
      <View style={styles.thumbWrap}>
        <AppImage
          key={auction?.productThumbnail ?? `auc-thumb-${auction?.id ?? 'none'}`}
          uri={auction?.productThumbnail}
          style={styles.thumb}
          placeholderIconSize={24}
        />
      </View>

      <View style={styles.body}>
        <View style={styles.topArea}>
          <View style={styles.metaRow}>
            <Text style={styles.codeText} numberOfLines={1}>
              {formatShortAuctionCode(auction?.id)}
            </Text>

            {isActive ? (
              <View style={styles.countdownPill}>
                <CountdownText
                  targetIso={auction?.endTime}
                  style={styles.countdownText}
                  onExpire={onCountdownExpire}
                />
              </View>
            ) : (
              <StatusBadge domain="auction" value={auction?.status} />
            )}
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {auction?.productTitle ?? 'Sản phẩm đấu giá'}
          </Text>

          {isLeading ? (
            <View style={styles.leadingPill}>
              <Text style={styles.leadingPillText} numberOfLines={1}>
                Đang dẫn đầu
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.footer}>
          <View style={styles.priceCol}>
            <Text style={styles.priceLabel}>{priceLabel}</Text>
            <Text style={styles.priceValue} numberOfLines={1}>
              {formatVnd(priceValue)}
            </Text>
          </View>

          <View style={[styles.ctaButton, isActive ? styles.ctaPrimary : styles.ctaSecondary]}>
            <Text
              style={[
                styles.ctaText,
                isActive ? styles.ctaPrimaryText : styles.ctaSecondaryText,
              ]}
              numberOfLines={1}
            >
              {ctaLabel}
            </Text>
            {isActive ? (
              <ArrowRight size={14} color={colors.white} strokeWidth={1.5} />
            ) : null}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  thumbWrap: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.stone,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexShrink: 0,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topArea: {
    gap: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  codeText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 11,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  countdownPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.vermilionSoft,
  },
  countdownText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    color: colors.vermilion,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  leadingPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.emeraldSoft,
  },
  leadingPillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    color: colors.emerald,
  },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  priceCol: {
    flex: 1,
    gap: 2,
  },
  priceLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 11,
    color: colors.muted,
  },
  priceValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 15,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  ctaButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
  },
  ctaPrimary: {
    backgroundColor: colors.vermilion,
  },
  ctaSecondary: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
  },
  ctaText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
  },
  ctaPrimaryText: {
    color: colors.white,
  },
  ctaSecondaryText: {
    color: colors.ink,
  },
});

export default AuctionCard;

