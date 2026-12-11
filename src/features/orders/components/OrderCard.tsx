import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Order } from '../../../api/order.api';
import { AppImage, StatusBadge } from '../../../components';
import { formatVnd } from '../../../lib/money';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatShortAuctionCode } from '../../auctions/utils/auctionHelper';
import {
  formatShortOrderCode,
  getOrderRoleLabel,
  isOrderBuyer,
} from '../utils/orderHelper';

export interface OrderCardProps {
  order: Order;
  currentUserId?: string | null;
  onPress: (order: Order) => void;
}

export function OrderCard({ order, currentUserId, onPress }: OrderCardProps) {
  const isBuyer = isOrderBuyer(order, currentUserId);
  const roleLabel = getOrderRoleLabel(order, currentUserId);
  const showPayCta = isBuyer && order?.status === 'PENDING_PAYMENT';

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(order)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Đơn hàng ${formatShortOrderCode(order?.id)}`}
    >
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          <Text style={styles.orderCode} numberOfLines={1}>
            {formatShortOrderCode(order?.id)}
          </Text>
          <View style={[styles.rolePill, isBuyer ? styles.rolePillBuyer : styles.rolePillSeller]}>
            <Text
              style={[
                styles.rolePillText,
                isBuyer ? styles.rolePillBuyerText : styles.rolePillSellerText,
              ]}
              numberOfLines={1}
            >
              {roleLabel}
            </Text>
          </View>
        </View>

        <StatusBadge domain="order" value={order?.status} />
      </View>

      <View style={styles.bodyRow}>
        <View style={styles.thumbWrap}>
          <AppImage
            key={order?.productThumbnail ?? `ord-thumb-${order?.id ?? 'none'}`}
            uri={order?.productThumbnail}
            style={styles.thumb}
            placeholderIconSize={20}
          />
        </View>

        <View style={styles.infoCol}>
          <Text style={styles.title} numberOfLines={2}>
            {order?.productTitle ?? 'Sản phẩm đấu giá'}
          </Text>
          <Text style={styles.subtext} numberOfLines={1}>
            Phiên {formatShortAuctionCode(order?.auctionId)} · COD
          </Text>
          <Text style={styles.amount} numberOfLines={1}>
            {formatVnd(order?.totalAmount)}
          </Text>
        </View>
      </View>

      {showPayCta ? (
        <View style={styles.ctaWrap}>
          <View style={styles.ctaButton}>
            <Text style={styles.ctaText}>Xem &amp; thanh toán</Text>
          </View>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  orderCode: {
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 12,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  rolePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  rolePillBuyer: {
    backgroundColor: colors.inkSoft,
  },
  rolePillSeller: {
    backgroundColor: colors.amberSoft,
  },
  rolePillText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
  },
  rolePillBuyerText: {
    color: colors.ink,
  },
  rolePillSellerText: {
    color: colors.amber,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  thumbWrap: {
    width: 64,
    height: 64,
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
  infoCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  subtext: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  amount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  ctaWrap: {
    paddingTop: spacing.md,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
  },
  ctaButton: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.vermilion,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
});

export default OrderCard;

