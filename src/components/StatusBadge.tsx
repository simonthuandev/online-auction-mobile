import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, fontFamily, radius, spacing } from '../theme';

export type StatusDomain =
  | 'auction'
  | 'product'
  | 'order'
  | 'payment'
  | 'paymentMethod'
  | 'condition'
  | 'role'
  | 'deposit'
  | 'sellerApplication';

export type StatusBadgeVariant = 'soft' | 'solid';

type BadgeTone = 'primary' | 'danger' | 'emerald' | 'amber' | 'neutral';

interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

const STATUS_MAP: Record<StatusDomain, Record<string, StatusMeta>> = {
  auction: {
    INITIALIZING: { label: 'Đang khởi tạo', tone: 'amber' },
    PENDING: { label: 'Sắp mở', tone: 'amber' },
    ACTIVE: { label: 'Đang diễn ra', tone: 'danger' },
    ENDED: { label: 'Đã kết thúc', tone: 'neutral' },
    CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  },
  product: {
    DRAFT: { label: 'Bản nháp', tone: 'neutral' },
    READY: { label: 'Sẵn sàng', tone: 'emerald' },
    RESERVED: { label: 'Đã giữ chỗ', tone: 'amber' },
    IN_AUCTION: { label: 'Đang đấu giá', tone: 'danger' },
    SOLD: { label: 'Đã bán', tone: 'neutral' },
  },
  order: {
    PENDING_PAYMENT: { label: 'Chờ thanh toán', tone: 'amber' },
    PAID: { label: 'Đã thanh toán', tone: 'emerald' },
    COMPLETED: { label: 'Hoàn tất', tone: 'emerald' },
    CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  },
  payment: {
    PENDING: { label: 'Chờ xác nhận', tone: 'amber' },
    SUCCESS: { label: 'Thành công', tone: 'emerald' },
    FAILED: { label: 'Thất bại', tone: 'danger' },
    EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  },
  paymentMethod: {
    COD: { label: 'Thanh toán COD', tone: 'neutral' },
    VNPAY: { label: 'VNPay', tone: 'primary' },
    CARD: { label: 'Thẻ đã lưu', tone: 'primary' },
  },
  condition: {
    NEW: { label: 'Mới', tone: 'emerald' },
    LIKE_NEW: { label: 'Như mới', tone: 'primary' },
    USED: { label: 'Đã dùng', tone: 'neutral' },
  },
  role: {
    USER: { label: 'Thành viên', tone: 'neutral' },
    SELLER: { label: 'Người bán', tone: 'amber' },
    ADMIN: { label: 'Quản trị viên', tone: 'danger' },
  },
  deposit: {
    HELD: { label: 'Đang tạm giữ', tone: 'emerald' },
    APPLIED: { label: 'Đã khấu trừ', tone: 'primary' },
    REFUNDED: { label: 'Đã hoàn trả', tone: 'neutral' },
    FORFEITED: { label: 'Đã tịch thu', tone: 'danger' },
  },
  sellerApplication: {
    PENDING: { label: 'Đang chờ duyệt', tone: 'amber' },
    APPROVED: { label: 'Đã duyệt', tone: 'emerald' },
    REJECTED: { label: 'Từ chối', tone: 'danger' },
  },
};

const TONE_SOFT_STYLES: Record<BadgeTone, { bg: string; text: string; border: string }> = {
  primary: {
    bg: colors.primaryContainer,
    text: colors.onPrimaryContainer,
    border: colors.primaryContainer,
  },
  danger: {
    bg: colors.dangerSoft,
    text: colors.dangerStrong,
    border: colors.dangerBorder,
  },
  emerald: {
    bg: colors.emeraldSoft,
    text: colors.emeraldStrong,
    border: colors.emeraldBorder,
  },
  amber: {
    bg: colors.amberSoft,
    text: colors.amberStrong,
    border: colors.amberBorder,
  },
  neutral: {
    bg: colors.surfaceLow,
    text: colors.muted,
    border: colors.hairline,
  },
};

const TONE_SOLID_STYLES: Record<BadgeTone, { bg: string; text: string; border: string }> = {
  primary: { bg: colors.primary, text: colors.white, border: colors.primary },
  danger: { bg: colors.dangerStrong, text: colors.white, border: colors.dangerStrong },
  emerald: { bg: colors.emeraldStrong, text: colors.white, border: colors.emeraldStrong },
  amber: { bg: colors.amberStrong, text: colors.white, border: colors.amberStrong },
  neutral: { bg: colors.ink, text: colors.white, border: colors.ink },
};

export interface StatusBadgeProps {
  domain: StatusDomain;
  value: string | null | undefined;
  variant?: StatusBadgeVariant;
  style?: StyleProp<ViewStyle>;
}

/**
 * Renders natural Vietnamese status badges aligned with Auction Trust DESIGN.md.
 * Never exposes raw uppercase database enums or transparent image overlays.
 */
export function StatusBadge({
  domain,
  value,
  variant = 'soft',
  style,
}: StatusBadgeProps) {
  const key = (value ?? '').toUpperCase();
  const meta: StatusMeta = STATUS_MAP[domain]?.[key] ?? {
    label: 'Chưa cập nhật',
    tone: 'neutral',
  };
  const palette =
    variant === 'solid'
      ? TONE_SOLID_STYLES[meta.tone]
      : TONE_SOFT_STYLES[meta.tone];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  text: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    lineHeight: 15,
  },
});

export default StatusBadge;
