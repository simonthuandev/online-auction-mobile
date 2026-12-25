import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Bell,
  Check,
  ChevronRight,
  Clock,
  Gavel,
  Receipt,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from 'lucide-react-native';
import type { Notification } from '../../../api/notification.api';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  formatNotificationTime,
  getNotificationTypeMeta,
  resolveNotificationTarget,
  type NotificationTone,
} from '../utils/notificationHelper';

export interface NotificationItemProps {
  item: Notification;
  onPress: (item: Notification) => void;
  onMarkRead?: (item: Notification) => void;
  onDelete?: (item: Notification) => void;
  disabled?: boolean;
}

const TONE_PALETTE: Record<
  NotificationTone,
  { iconBg: string; iconColor: string; tagBg: string; tagText: string }
> = {
  danger: {
    iconBg: colors.dangerSoft,
    iconColor: colors.dangerStrong,
    tagBg: colors.dangerSoft,
    tagText: colors.dangerStrong,
  },
  primary: {
    iconBg: colors.primaryContainer,
    iconColor: colors.primary,
    tagBg: colors.primaryContainer,
    tagText: colors.onPrimaryContainer,
  },
  emerald: {
    iconBg: colors.emeraldSoft,
    iconColor: colors.emeraldStrong,
    tagBg: colors.emeraldSoft,
    tagText: colors.emeraldStrong,
  },
  amber: {
    iconBg: colors.amberSoft,
    iconColor: colors.amberStrong,
    tagBg: colors.amberSoft,
    tagText: colors.amberStrong,
  },
  neutral: {
    iconBg: colors.surfaceLow,
    iconColor: colors.ink,
    tagBg: colors.surfaceLow,
    tagText: colors.muted,
  },
};

function renderTypeIcon(type: Notification['type'] | string | undefined, iconColor: string) {
  switch (type) {
    case 'AUCTION_WON':
      return <Gavel size={20} color={iconColor} strokeWidth={1.7} />;
    case 'OUTBID':
      return <TrendingUp size={20} color={iconColor} strokeWidth={1.7} />;
    case 'AUCTION_ENDED':
      return <Clock size={20} color={iconColor} strokeWidth={1.7} />;
    case 'PAYMENT_SUCCESS':
      return <Receipt size={20} color={iconColor} strokeWidth={1.7} />;
    case 'FRAUD_ALERT':
      return <ShieldAlert size={20} color={iconColor} strokeWidth={1.7} />;
    default:
      return <Bell size={20} color={iconColor} strokeWidth={1.7} />;
  }
}

export function NotificationItem({
  item,
  onPress,
  onMarkRead,
  onDelete,
  disabled = false,
}: NotificationItemProps) {
  const isUnread = !item?.isRead;
  const meta = getNotificationTypeMeta(item?.type);
  const palette = TONE_PALETTE[meta.tone];
  const target = resolveNotificationTarget(item);
  const formattedTime = formatNotificationTime(item?.createdAt);
  const showActionRow = Boolean((isUnread && onMarkRead) || onDelete);

  return (
    <TouchableOpacity
      style={[styles.card, isUnread && styles.cardUnread]}
      onPress={() => onPress(item)}
      disabled={disabled}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={item?.title ?? 'Thông báo'}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: isUnread ? palette.iconBg : colors.surfaceLow },
        ]}
      >
        {renderTypeIcon(item?.type, isUnread ? palette.iconColor : colors.muted)}
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={[styles.title, isUnread ? styles.titleUnread : styles.titleRead]}
            numberOfLines={2}
          >
            {item?.title ?? 'Thông báo mới'}
          </Text>
          {isUnread ? <View style={styles.unreadDot} /> : null}
        </View>

        {item?.message ? (
          <Text style={styles.message} numberOfLines={3}>
            {item.message}
          </Text>
        ) : null}

        <View style={styles.footerRow}>
          <View style={styles.metaLeft}>
            <View style={[styles.typeTag, { backgroundColor: palette.tagBg }]}>
              <Text
                style={[styles.typeTagText, { color: palette.tagText }]}
                numberOfLines={1}
              >
                {meta.label}
              </Text>
            </View>
            <Text style={styles.timeText} numberOfLines={1}>
              {formattedTime}
            </Text>
          </View>

          {target && meta.actionHint ? (
            <View style={styles.actionHintRow}>
              <Text style={styles.actionHintText} numberOfLines={1}>
                {meta.actionHint}
              </Text>
              <ChevronRight size={14} color={colors.primary} strokeWidth={1.8} />
            </View>
          ) : null}
        </View>

        {showActionRow ? (
          <View style={styles.controlsRow}>
            {isUnread && onMarkRead ? (
              <TouchableOpacity
                style={styles.controlBtnRead}
                onPress={() => onMarkRead(item)}
                disabled={disabled}
                activeOpacity={0.75}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Đánh dấu đã đọc"
              >
                <Check size={14} color={colors.primary} strokeWidth={2.2} />
                <Text style={styles.controlReadText}>Đánh dấu đã đọc</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            {onDelete ? (
              <TouchableOpacity
                style={styles.controlBtnDelete}
                onPress={() => onDelete(item)}
                disabled={disabled}
                activeOpacity={0.75}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Xóa thông báo"
              >
                <Trash2 size={14} color={colors.dangerStrong} strokeWidth={1.9} />
                <Text style={styles.controlDeleteText}>Xóa</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    minHeight: 56,
  },
  cardUnread: {
    borderColor: colors.primaryContainer,
    borderLeftWidth: 3.5,
    borderLeftColor: colors.primary,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  content: {
    flex: 1,
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  titleUnread: {
    fontFamily: fontFamily.sansBold,
  },
  titleRead: {
    fontFamily: fontFamily.sansMedium,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    marginTop: 6,
    flexShrink: 0,
  },
  message: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  typeTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  typeTagText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
  timeText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.subtle,
    flexShrink: 1,
  },
  actionHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  actionHintText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.primary,
  },
  controlsRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  controlBtnRead: {
    minHeight: 32,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceLow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlReadText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.primary,
  },
  controlBtnDelete: {
    minHeight: 32,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlDeleteText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.dangerStrong,
  },
});

export default NotificationItem;
