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
  const isHeld = hasDeposit || depositStatus === 'HELD';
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

