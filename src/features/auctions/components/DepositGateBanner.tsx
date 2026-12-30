import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ShieldAlert, ShieldCheck, Wallet } from 'lucide-react-native';
import type { AuctionDepositStatus } from '../../../api/auction.api';
import { StatusBadge } from '../../../components';
import { formatVnd } from '../../../lib/money';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatDepositRate } from '../utils/depositHelper';

export interface DepositGateBannerProps {
  depositRateBps: number;
  depositAmount: string;
  hasDeposit: boolean;
  depositStatus: AuctionDepositStatus;
  canDeposit: boolean;
  isAuthenticated: boolean;
  onPressDeposit: () => void;
  onRequireLogin: () => void;
}

/**
 * Displays the 4-tier deposit requirement and current user's deposit status
 * in AuctionRoomScreen (available during both PENDING and ACTIVE phases).
 */
export function DepositGateBanner({
  depositRateBps,
  depositAmount,
  hasDeposit,
  depositStatus,
  canDeposit,
  isAuthenticated,
  onPressDeposit,
  onRequireLogin,
}: DepositGateBannerProps) {
  const isHeld = depositStatus === 'HELD' || (hasDeposit && !depositStatus);
  const rateLabel = formatDepositRate(depositRateBps);
  const amountLabel = formatVnd(depositAmount);

  if (isAuthenticated && isHeld) {
    return (
      <View style={[styles.banner, styles.bannerHeld]}>
        <View style={styles.row}>
          <ShieldCheck size={18} color={colors.emeraldStrong} strokeWidth={1.75} />
          <View style={styles.meta}>
            <Text style={[styles.title, { color: colors.emeraldStrong }]}>
              Đã tạm giữ tiền cọc ({amountLabel})
            </Text>
            <Text style={styles.sub}>
              Mức cọc {rateLabel} giá khởi điểm • Bạn đủ điều kiện đặt giá.
            </Text>
          </View>
          <StatusBadge domain="deposit" value={depositStatus ?? 'HELD'} />
        </View>
      </View>
    );
  }

  if (isAuthenticated && depositStatus === 'APPLIED') {
    return (
      <View style={[styles.banner, styles.bannerHeld]}>
        <View style={styles.row}>
          <ShieldCheck size={18} color={colors.emeraldStrong} strokeWidth={1.75} />
          <View style={styles.meta}>
            <Text style={[styles.title, { color: colors.emeraldStrong }]}>
              Tiền cọc đã khấu trừ ({amountLabel})
            </Text>
            <Text style={styles.sub}>
              Khoản cọc đã được khấu trừ trực tiếp vào đơn hàng thắng đấu giá.
            </Text>
          </View>
          <StatusBadge domain="deposit" value="APPLIED" />
        </View>
      </View>
    );
  }

  if (isAuthenticated && depositStatus === 'REFUNDED') {
    return (
      <View style={[styles.banner, styles.bannerNeutral]}>
        <View style={styles.row}>
          <ShieldCheck size={18} color={colors.primary} strokeWidth={1.75} />
          <View style={styles.meta}>
            <Text style={[styles.title, { color: colors.ink }]}>
              Đã hoàn tiền cọc ({amountLabel})
            </Text>
            <Text style={styles.sub}>
              Tiền cọc {rateLabel} đã được hoàn lại thẻ của bạn.
            </Text>
          </View>
          <StatusBadge domain="deposit" value="REFUNDED" />
        </View>

        {canDeposit ? (
          <TouchableOpacity
            style={styles.cta}
            onPress={onPressDeposit}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Wallet size={16} color={colors.white} strokeWidth={1.75} />
            <Text style={styles.ctaText}>Nộp cọc {amountLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  if (isAuthenticated && depositStatus === 'FORFEITED') {
    return (
      <View style={[styles.banner, styles.bannerDanger]}>
        <View style={styles.row}>
          <ShieldAlert size={18} color={colors.dangerStrong} strokeWidth={1.75} />
          <View style={styles.meta}>
            <Text style={[styles.title, { color: colors.dangerStrong }]}>
              Tiền cọc đã bị tịch thu ({amountLabel})
            </Text>
            <Text style={styles.sub}>
              Khoản cọc đã bị tịch thu do quá hạn thanh toán đơn hàng.
            </Text>
          </View>
          <StatusBadge domain="deposit" value="FORFEITED" />
        </View>

        {canDeposit ? (
          <TouchableOpacity
            style={styles.cta}
            onPress={onPressDeposit}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Wallet size={16} color={colors.white} strokeWidth={1.75} />
            <Text style={styles.ctaText}>Nộp cọc {amountLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.banner, styles.bannerRequired]}>
      <View style={styles.row}>
        <ShieldAlert size={18} color={colors.amberStrong} strokeWidth={1.75} />
        <View style={styles.meta}>
          <Text style={[styles.title, { color: colors.amberStrong }]}>
            Yêu cầu đặt cọc {rateLabel} ({amountLabel})
          </Text>
          <Text style={styles.sub}>
            {depositStatus === 'REFUNDED' || depositStatus === 'FORFEITED'
              ? 'Cần nộp cọc mới để tham gia phiên này.'
              : 'Nộp cọc trước khi phiên mở hoặc ngay khi đang diễn ra để đặt giá.'}
          </Text>
        </View>
        {depositStatus ? <StatusBadge domain="deposit" value={depositStatus} /> : null}
      </View>

      {canDeposit ? (
        <TouchableOpacity
          style={styles.cta}
          onPress={isAuthenticated ? onPressDeposit : onRequireLogin}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Wallet size={16} color={colors.white} strokeWidth={1.75} />
          <Text style={styles.ctaText}>
            {isAuthenticated ? `Nộp cọc ${amountLabel}` : 'Đăng nhập để nộp cọc'}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: layout.borderWidth,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bannerHeld: {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emeraldBorder,
  },
  bannerRequired: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amberBorder,
  },
  bannerNeutral: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.hairline,
  },
  bannerDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 13,
    lineHeight: 18,
  },
  sub: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  ctaText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.white,
  },
});

export default DepositGateBanner;

