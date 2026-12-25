import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { CalendarDays, Store } from 'lucide-react-native';
import { usePublicUserQuery } from '../features/auth/hooks/useAuth';
import { colors, fontFamily, layout, radius, spacing } from '../theme';
import { AppImage } from './AppImage';
import { Skeleton } from './Skeleton';
import { StatusBadge } from './StatusBadge';

export interface SellerInfoCardProps {
  sellerId?: string | null;
  onViewStore?: (sellerId: string, sellerName: string) => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

function formatJoinedMonthYear(isoString?: string | null): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `Tham gia từ ${month}/${year}`;
}

function getInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'S';
  return trimmed.charAt(0).toUpperCase();
}

/**
 * Displays real public seller profile from GET /api/users/{id}/public.
 * Omits non-DB copy such as ratings, messaging, or escrow claims.
 */
export function SellerInfoCard({
  sellerId,
  onViewStore,
  compact = false,
  style,
}: SellerInfoCardProps) {
  const cleanSellerId = sellerId?.trim() ?? '';
  const sellerQuery = usePublicUserQuery(cleanSellerId || undefined);

  if (!cleanSellerId) {
    return null;
  }

  if (sellerQuery.isLoading && !sellerQuery.data) {
    return (
      <View style={[styles.card, compact && styles.cardCompact, style]}>
        <Skeleton width={44} height={44} borderRadius={radius.full} />
        <View style={styles.skeletonInfo}>
          <Skeleton width="58%" height={16} />
          <Skeleton width="42%" height={13} />
        </View>
      </View>
    );
  }

  const seller = sellerQuery.data;
  const fallbackName = `Người bán #${cleanSellerId.slice(0, 6).toUpperCase()}`;
  const sellerName = seller?.name?.trim() || fallbackName;
  const avatarUrl = seller?.avatarUrl?.trim() || null;
  const joinedLabel = formatJoinedMonthYear(seller?.joinedAt);

  return (
    <View style={[styles.card, compact && styles.cardCompact, style]}>
      <View style={styles.mainRow}>
        <View style={styles.avatarWrap}>
          {avatarUrl ? (
            <AppImage
              key={avatarUrl}
              uri={avatarUrl}
              style={styles.avatarImage}
              contentFit="cover"
              placeholderIconSize={20}
            />
          ) : (
            <Text style={styles.avatarInitial}>{getInitial(sellerName)}</Text>
          )}
        </View>

        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.sellerName} numberOfLines={1}>
              {sellerName}
            </Text>
            {seller?.role ? (
              <StatusBadge domain="role" value={seller.role} />
            ) : null}
          </View>

          {joinedLabel ? (
            <View style={styles.joinedRow}>
              <CalendarDays size={13} color={colors.subtle} strokeWidth={1.6} />
              <Text style={styles.joinedText} numberOfLines={1}>
                {joinedLabel}
              </Text>
            </View>
          ) : (
            <Text style={styles.joinedText} numberOfLines={1}>
              Mã người bán: #{cleanSellerId.slice(0, 8).toUpperCase()}
            </Text>
          )}
        </View>
      </View>

      {onViewStore ? (
        <TouchableOpacity
          style={styles.storeButton}
          onPress={() => onViewStore(cleanSellerId, sellerName)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Xem gian hàng của ${sellerName}`}
        >
          <Store size={15} color={colors.primary} strokeWidth={1.8} />
          <Text style={styles.storeButtonText}>Xem gian hàng</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardCompact: {
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  skeletonInfo: {
    flex: 1,
    gap: spacing.xs + 2,
  },
  avatarWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.primaryContainer,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    color: colors.onPrimaryContainer,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sellerName: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.ink,
    flexShrink: 1,
  },
  joinedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  joinedText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  storeButton: {
    minHeight: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  storeButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.primary,
  },
});

export default SellerInfoCard;
