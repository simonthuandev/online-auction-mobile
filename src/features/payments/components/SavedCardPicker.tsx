import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CheckCircle2, Circle, CreditCard, Plus } from 'lucide-react-native';
import type { SavedCard } from '../../../api/payment.api';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatCardBrand, formatCardExpiry } from '../hooks/usePaymentMethods';

export interface SavedCardPickerProps {
  cards: SavedCard[];
  selectedCardId: string | null;
  onSelect: (cardId: string) => void;
  onAddCard: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  disabled?: boolean;
}

/**
 * Reusable selectable list of masked saved cards with an "add card" entry.
 * Used by DepositPayModal and PaymentPanel (CARD checkout).
 */
export function SavedCardPicker({
  cards,
  selectedCardId,
  onSelect,
  onAddCard,
  isLoading,
  isError,
  onRetry,
  disabled,
}: SavedCardPickerProps) {
  if (isLoading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.stateText}>Đang tải thẻ đã lưu...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isError ? (
        <TouchableOpacity style={styles.stateBox} onPress={onRetry} activeOpacity={0.8}>
          <Text style={styles.errorText}>Không thể tải thẻ đã lưu. Chạm để thử lại.</Text>
        </TouchableOpacity>
      ) : null}

      {(cards ?? []).map((card) => {
        const isSelected = card.id === selectedCardId;
        return (
          <TouchableOpacity
            key={card.id}
            style={[styles.cardRow, isSelected && styles.cardRowSelected]}
            onPress={() => onSelect(card.id)}
            disabled={disabled}
            activeOpacity={0.85}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
          >
            <CreditCard
              size={20}
              color={isSelected ? colors.primary : colors.muted}
              strokeWidth={1.5}
            />
            <View style={styles.cardMeta}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {formatCardBrand(card.cardBrand)}{' '}
                <Text style={styles.mono}>**** {card.last4 ?? '----'}</Text>
              </Text>
              <Text style={styles.cardSub} numberOfLines={1}>
                {card.cardHolderName ?? 'Chủ thẻ'} •{' '}
                <Text style={styles.mono}>{formatCardExpiry(card)}</Text>
                {card.isDefault ? ' • Mặc định' : ''}
              </Text>
            </View>
            {isSelected ? (
              <CheckCircle2 size={20} color={colors.primary} strokeWidth={1.5} />
            ) : (
              <Circle size={20} color={colors.outline} strokeWidth={1.5} />
            )}
          </TouchableOpacity>
        );
      })}

      {!isError && (cards ?? []).length === 0 ? (
        <Text style={styles.stateText}>Bạn chưa lưu thẻ nào.</Text>
      ) : null}

      <TouchableOpacity
        style={styles.addRow}
        onPress={onAddCard}
        disabled={disabled}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <Plus size={18} color={colors.primary} strokeWidth={1.5} />
        <Text style={styles.addText}>Thêm thẻ mới</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  stateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  stateText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  errorText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  cardRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceLow,
  },
  cardMeta: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  cardSub: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  mono: {
    fontFamily: fontFamily.monoMedium,
    fontVariant: ['tabular-nums'],
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderStyle: 'dashed',
    borderColor: colors.primary,
  },
  addText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.primary,
  },
});

export default SavedCardPicker;

