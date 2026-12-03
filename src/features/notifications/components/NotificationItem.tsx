import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bell, ChevronRight, Clock, Gavel, Receipt, TrendingUp } from 'lucide-react-native';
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
  disabled?: boolean;
}

const TONE_PALETTE: Record<NotificationTone, { iconBg: string; iconColor: string; tagBg: string; tagText: string }> = {
  vermilion: {
    iconBg: colors.vermilionSoft,
    iconColor: colors.vermilion,
    tagBg: colors.vermilionSoft,
    tagText: colors.vermilion,
  },
  emerald: {
    iconBg: colors.emeraldSoft,
    iconColor: colors.emerald,
    tagBg: colors.emeraldSoft,
    tagText: colors.emerald,
  },
  amber: {
    iconBg: colors.amberSoft,
    iconColor: colors.amber,
    tagBg: colors.amberSoft,
    tagText: colors.amber,
  },
  neutral: {
    iconBg: colors.stone,
    iconColor: colors.ink,
    tagBg: colors.stone,
    tagText: colors.muted,
  },
};

function renderTypeIcon(type: Notification['type'] | undefined, iconColor: string) {
  switch (type) {
    case 'AUCTION_WON':
      return <Gavel size={20} color={iconColor} strokeWidth={1.5} />;
    case 'OUTBID':
      return <TrendingUp size={20} color={iconColor} strokeWidth={1.5} />;
    case 'AUCTION_ENDED':
      return <Clock size={20} color={iconColor} strokeWidth={1.5} />;
    case 'PAYMENT_SUCCESS':
      return <Receipt size={20} color={iconColor} strokeWidth={1.5} />;
    default:
      return <Bell size={20} color={iconColor} strokeWidth={1.5} />;
  }
}

export function NotificationItem({ item, onPress, disabled = false }: NotificationItemProps) {
  const isUnread = !item?.isRead;
  const meta = getNotificationTypeMeta(item?.type);
  const palette = TONE_PALETTE[meta.tone];
  const target = resolveNotificationTarget(item);
  const formattedTime = formatNotificationTime(item?.createdAt);

  return (
    <TouchableOpacity
      style={[styles.card, isUnread && styles.cardUnread]}
      onPress={() => onPress(item)}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={item?.title ?? 'Thông báo'}
    >
      <View style={[styles.iconBox, { backgroundColor: isUnread ? palette.iconBg : colors.stone }]}>
        {renderTypeIcon(item?.type, isUnread ? palette.iconColor : colors.ink)}
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={[styles.title, isUnread ? styles.titleUnread : styles.titleRead]} numberOfLines={2}>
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
              <Text style={[styles.typeTagText, { color: palette.tagText }]} numberOfLines={1}>
                {meta.label}
              </Text>
            </View>
            <Text style={styles.timeText} numberOfLines={1}>
              {formattedTime}
            </Text>
          </View>

          {target && meta.actionHint ? (
            <View style={styles.actionRow}>
              <Text style={styles.actionText} numberOfLines={1}>
                {meta.actionHint}
              </Text>
              <ChevronRight size={14} color={colors.muted} strokeWidth={1.5} />
            </View>
          ) : null}
        </View>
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
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    minHeight: 56,
  },
  cardUnread: {
    borderColor: colors.hairline,
    borderLeftWidth: 3,
    borderLeftColor: colors.vermilion,
  },
  iconBox: {
    width: 40,
    height: 40,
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
    fontSize: 14,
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
    backgroundColor: colors.vermilion,
    marginTop: 6,
    flexShrink: 0,
  },
  message: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 19,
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
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  typeTagText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
  timeText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
    flexShrink: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  actionText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
});

export default NotificationItem;

