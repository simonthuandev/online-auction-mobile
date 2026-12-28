import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CreditCard, Plus, Trash2 } from 'lucide-react-native';
import type { SavedCard } from '../../../api/payment.api';
import {
  CardSkeleton,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  showToast,
} from '../../../components';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { AddCardModal } from '../components/AddCardModal';
import {
  formatCardBrand,
  formatCardExpiry,
  useDeleteSavedCardMutation,
  useSavedCardsQuery,
} from '../hooks/usePaymentMethods';

function PaymentMethodsContent() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const cardsQuery = useSavedCardsQuery(isAuthenticated);
  const { refetch } = cardsQuery;
  const deleteMutation = useDeleteSavedCardMutation();

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const confirmDelete = (card: SavedCard) => {
    Alert.alert(
      'Gỡ thẻ',
      `Bạn có chắc muốn gỡ thẻ ${formatCardBrand(card.cardBrand)} **** ${card.last4 ?? '----'}?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Gỡ thẻ',
          style: 'destructive',
          onPress: () => {
            setDeletingId(card.id);
            deleteMutation.mutate(card.id, {
              onSuccess: () => {
                showToast({
                  type: 'success',
                  title: 'Đã gỡ thẻ',
                  message: `Thẻ **** ${card.last4 ?? '----'} đã được gỡ.`,
                });
              },
              onError: (err) => {
                showToast({
                  type: 'error',
                  title: 'Không thể gỡ thẻ',
                  message: err?.message || 'Vui lòng thử lại sau.',
                });
              },
              onSettled: () => setDeletingId(null),
            });
          },
        },
      ]
    );
  };

  if (cardsQuery.isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.listContent}>
          <CardSkeleton />
          <CardSkeleton />
        </View>
      </View>
    );
  }

  if (cardsQuery.isError && !cardsQuery.data) {
    return (
      <View style={[styles.container, styles.centerPad]}>
        <ErrorState
          title="Không thể tải phương thức thanh toán"
          message={cardsQuery.error?.message}
          onRetry={handleRefresh}
        />
      </View>
    );
  }

  const cards = cardsQuery.data ?? [];

  return (
    <View style={styles.container}>
      <FlatList
        data={cards}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={cardsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <Text style={styles.helper}>
            Thẻ đã lưu được dùng để nộp tiền cọc đấu giá và thanh toán đơn hàng. Hệ thống chỉ
            lưu 4 số cuối.
          </Text>
        }
        ListEmptyComponent={
          <EmptyState
            icon={<CreditCard size={24} color={colors.muted} strokeWidth={1.5} />}
            title="Chưa có thẻ nào"
            description="Thêm thẻ để nộp cọc và thanh toán nhanh hơn."
            actionLabel="Thêm thẻ"
            onAction={() => setIsAddOpen(true)}
          />
        }
        renderItem={({ item }) => (
          <View style={styles.cardItem}>
            <View style={styles.cardIcon}>
              <CreditCard size={22} color={colors.primary} strokeWidth={1.5} />
            </View>
            <View style={styles.cardMeta}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardBrand}>{formatCardBrand(item.cardBrand)}</Text>
                {item.isDefault ? (
                  <View style={styles.defaultBadge}>
                    <Text style={styles.defaultBadgeText}>Mặc định</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardNumber}>**** **** **** {item.last4 ?? '----'}</Text>
              <Text style={styles.cardHolder} numberOfLines={1}>
                {item.cardHolderName ?? 'Chủ thẻ'} • Hết hạn{' '}
                <Text style={styles.mono}>{formatCardExpiry(item)}</Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => confirmDelete(item)}
              disabled={deletingId === item.id}
              accessibilityLabel="Gỡ thẻ"
              activeOpacity={0.75}
            >
              {deletingId === item.id ? (
                <ActivityIndicator size="small" color={colors.dangerStrong} />
              ) : (
                <Trash2 size={18} color={colors.dangerStrong} strokeWidth={1.5} />
              )}
            </TouchableOpacity>
          </View>
        )}
        ListFooterComponent={
          cards.length > 0 ? (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setIsAddOpen(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <Plus size={18} color={colors.white} strokeWidth={1.75} />
              <Text style={styles.addButtonText}>Thêm thẻ mới</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <AddCardModal visible={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </View>
  );
}

export default function PaymentMethodsScreen() {
  return (
    <ErrorBoundary>
      <PaymentMethodsContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  centerPad: {
    padding: spacing.lg,
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
    flexGrow: 1,
  },
  helper: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  cardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMeta: {
    flex: 1,
    gap: 2,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardBrand: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.ink,
  },
  defaultBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.primaryContainer,
  },
  defaultBadgeText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    color: colors.onPrimaryContainer,
  },
  cardNumber: {
    fontFamily: fontFamily.monoMedium,
    fontVariant: ['tabular-nums'],
    fontSize: 14,
    color: colors.ink,
    letterSpacing: 0.5,
  },
  cardHolder: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  mono: {
    fontFamily: fontFamily.monoMedium,
    fontVariant: ['tabular-nums'],
  },
  deleteButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  addButtonText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.white,
  },
});
