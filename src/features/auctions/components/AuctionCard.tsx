import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowRight, Clock } from 'lucide-react-native';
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

  const ctaLabel = isActive
    ? 'Vào phòng'
    : isPending
      ? 'Xem chi tiết phiên'
      : 'Xem kết quả';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(auction)}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={auction?.productTitle ?? 'Phiên đấu giá'}
    >
      <View style={styles.topRow}>
        <View style={styles.thumbWrap}>
          <AppImage
            key={auction?.productThumbnail ?? `auc-thumb-${auction?.id ?? 'none'}`}
            uri={auction?.productThumbnail}
            style={styles.thumb}
            placeholderIconSize={24}
          />
        </View>

        <View style={styles.infoCol}>
          <View style={styles.metaRow}>
            <Text style={styles.codeText} numberOfLines={1}>
              {formatShortAuctionCode(auction?.id)}
            </Text>

            {isActive ? (
              <View style={styles.countdownPill}>
                <View style={styles.liveDot} />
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

          {isPending ? (
            <View style={styles.pendingCountdownRow}>
              <Clock size={12} color={colors.amberStrong} strokeWidth={1.9} />
              <Text style={styles.pendingCountdownLabel}>Mở sau: </Text>
              <CountdownText
                targetIso={auction?.startTime}
                style={styles.pendingCountdownValue}
                onExpire={onCountdownExpire}
              />
            </View>
          ) : null}

          {isLeading ? (
            <View style={styles.leadingPill}>
              <Text style={styles.leadingPillText} numberOfLines={1}>
                Đang dẫn đầu
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.priceBox}>
          <Text style={styles.priceLabel}>{priceLabel}</Text>
          <Text
            style={[styles.priceValue, isActive && styles.priceValueActive]}
            numberOfLines={1}
          >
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
            <ArrowRight size={14} color={colors.white} strokeWidth={2} />
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  thumbWrap: {
    width: 100,
    height: 100,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexShrink: 0,
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  infoCol: {
    flex: 1,
    gap: spacing.xs + 2,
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
    color: colors.subtle,
    fontVariant: ['tabular-nums'],
  },
  countdownPill: {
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
  countdownText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    color: colors.dangerStrong,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  pendingCountdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  pendingCountdownLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.amberStrong,
    marginLeft: 4,
  },
  pendingCountdownValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 12,
    color: colors.amberStrong,
    fontVariant: ['tabular-nums'],
  },
  leadingPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
  },
  leadingPillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    color: colors.emeraldStrong,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  priceBox: {
    flex: 1,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  priceLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 11,
    color: colors.muted,
  },
  priceValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  priceValueActive: {
    color: colors.primary,
  },
  ctaButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexShrink: 0,
  },
  ctaPrimary: {
    backgroundColor: colors.primary,
  },
  ctaSecondary: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.outline,
  },
  ctaText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
  },
  ctaPrimaryText: {
    color: colors.white,
  },
  ctaSecondaryText: {
    color: colors.ink,
  },
});

export default AuctionCard;
