import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, fontFamily, radius, spacing } from '../theme';

export type StatusDomain = 'auction' | 'product' | 'order' | 'payment' | 'condition' | 'role';

type BadgeTone = 'vermilion' | 'emerald' | 'amber' | 'neutral';

interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

const STATUS_MAP: Record<StatusDomain, Record<string, StatusMeta>> = {
  auction: {
    INITIALIZING: { label: 'Đang khởi tạo', tone: 'amber' },
    PENDING: { label: 'Sắp mở', tone: 'amber' },
    ACTIVE: { label: 'Đang diễn ra', tone: 'vermilion' },
    ENDED: { label: 'Đã kết thúc', tone: 'neutral' },
    CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  },
  product: {
    DRAFT: { label: 'Bản nháp', tone: 'neutral' },
    READY: { label: 'Sẵn sàng', tone: 'emerald' },
    RESERVED: { label: 'Đã giữ chỗ', tone: 'amber' },
    IN_AUCTION: { label: 'Đang đấu giá', tone: 'vermilion' },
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
    FAILED: { label: 'Thất bại', tone: 'vermilion' },
    EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  },
  condition: {
    NEW: { label: 'Mới', tone: 'emerald' },
    LIKE_NEW: { label: 'Như mới', tone: 'neutral' },
    USED: { label: 'Đã dùng', tone: 'neutral' },
  },
  role: {
    USER: { label: 'Thành viên', tone: 'neutral' },
    SELLER: { label: 'Người bán', tone: 'amber' },
    ADMIN: { label: 'Quản trị viên', tone: 'vermilion' },
  },
};

const TONE_STYLES: Record<BadgeTone, { bg: string; text: string }> = {
  vermilion: { bg: colors.vermilionSoft, text: colors.vermilion },
  emerald: { bg: colors.emeraldSoft, text: colors.emerald },
  amber: { bg: colors.amberSoft, text: colors.amber },
  neutral: { bg: colors.stone, text: colors.muted },
};

export interface StatusBadgeProps {
  domain: StatusDomain;
  value: string | null | undefined;
  style?: StyleProp<ViewStyle>;
}

/**
 * Renders natural Vietnamese status badges aligned with DESIGN.md.
 * Never exposes raw uppercase database enums in the UI.
 */
export function StatusBadge({ domain, value, style }: StatusBadgeProps) {
  const key = (value ?? '').toUpperCase();
  const meta: StatusMeta = STATUS_MAP[domain]?.[key] ?? {
    label: 'Chưa cập nhật',
    tone: 'neutral',
  };
  const palette = TONE_STYLES[meta.tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  text: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    lineHeight: 15,
  },
});

export default StatusBadge;
