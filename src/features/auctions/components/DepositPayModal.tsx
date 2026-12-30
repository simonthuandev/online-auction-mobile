import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ShieldCheck, Wallet, X } from 'lucide-react-native';
import { AppApiError } from '../../../api/client';
import { showToast } from '../../../components';
import { generateIdempotencyKey } from '../../../lib/idempotency';
import { formatVnd } from '../../../lib/money';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { AddCardModal } from '../../payments/components/AddCardModal';
import { SavedCardPicker } from '../../payments/components/SavedCardPicker';
import {
  useCreateDepositMutation,
  useSavedCardsQuery,
} from '../../payments/hooks/usePaymentMethods';
import { auctionKeys } from '../hooks/useAuctions';
import { formatDepositRate } from '../utils/depositHelper';

export interface DepositPayModalProps {
  visible: boolean;
  auctionId: string;
  auctionTitle?: string | null;
  depositRateBps: number;
  depositAmount: string;
  onClose: () => void;
  onSuccess?: () => void;
}

/**
 * Bottom-sheet modal for choosing a SavedCard (or adding one) and paying the auction deposit
 * via POST /api/deposits with Idempotency-Key.
 */
export function DepositPayModal({
  visible,
  auctionId,
  auctionTitle,
  depositRateBps,
  depositAmount,
  onClose,
  onSuccess,
}: DepositPayModalProps) {
  const queryClient = useQueryClient();
  const cardsQuery = useSavedCardsQuery(visible);
  const createDepositMutation = useCreateDepositMutation();

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [isAddCardOpen, setIsAddCardOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pendingAttemptRef = useRef<{ cardId: string; key: string } | null>(null);

  const cards = useMemo(() => cardsQuery.data ?? [], [cardsQuery.data]);

  const effectiveCardId = useMemo(() => {
    if (selectedCardId && cards.some((c) => c.id === selectedCardId)) {
      return selectedCardId;
    }
    const defaultCard = cards.find((c) => c.isDefault) ?? cards[0];
    return defaultCard?.id ?? null;
  }, [cards, selectedCardId]);

  const handleClose = () => {
    if (createDepositMutation.isPending) return;
    setError(null);
    onClose();
  };

  const handlePayDeposit = async () => {
    if (!effectiveCardId) {
      setError('Vui lòng chọn hoặc thêm thẻ thanh toán trước khi nộp cọc.');
      return;
    }

    setError(null);
    let key =
      pendingAttemptRef.current?.cardId === effectiveCardId
        ? pendingAttemptRef.current.key
        : '';
    if (!key) {
      key = generateIdempotencyKey();
      pendingAttemptRef.current = { cardId: effectiveCardId, key };
    }

    try {
      await createDepositMutation.mutateAsync({
        auctionId,
        cardId: effectiveCardId,
        idempotencyKey: key,
      });
      pendingAttemptRef.current = null;
      await queryClient.invalidateQueries({
        queryKey: auctionKeys.depositStatus(auctionId),
      });
      showToast({
        type: 'success',
        title: 'Đã tạm giữ tiền cọc',
        message: `Đã tạm giữ ${formatVnd(depositAmount)}. Bạn có thể đặt giá ngay.`,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      const status =
        err instanceof AppApiError
          ? err.status
          : (err as { status?: number } | undefined)?.status;
      const isBusinessError =
        status === 400 ||
        status === 401 ||
        status === 403 ||
        status === 404 ||
        status === 409;

      if (isBusinessError) {
        pendingAttemptRef.current = null;
      }

      if (status === 409) {
        await queryClient.invalidateQueries({
          queryKey: auctionKeys.depositStatus(auctionId),
        });
        showToast({
          type: 'info',
          title: 'Đã nộp cọc trước đó',
          message: 'Bạn đã nộp tiền cọc cho phiên đấu giá này.',
        });
        onSuccess?.();
        onClose();
        return;
      }

      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Không thể nộp cọc lúc này. Vui lòng thử lại.';
      setError(message);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={handleClose}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <Wallet size={20} color={colors.primary} strokeWidth={1.6} />
                <Text style={styles.title}>Nộp tiền cọc tham gia</Text>
              </View>
              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeButton}
                accessibilityLabel="Đóng"
                activeOpacity={0.75}
              >
                <X size={20} color={colors.muted} strokeWidth={1.5} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel} numberOfLines={2}>
                  {auctionTitle ?? 'Phiên đấu giá'}
                </Text>
                <View style={styles.amountRow}>
                  <Text style={styles.amountTitle}>
                    Tiền cọc ({formatDepositRate(depositRateBps)})
                  </Text>
                  <Text style={styles.amountValue}>{formatVnd(depositAmount)}</Text>
                </View>
              </View>

              <View style={styles.noticeBox}>
                <ShieldCheck size={16} color={colors.emeraldStrong} strokeWidth={1.5} />
                <Text style={styles.noticeText}>
                  Tiền cọc được hoàn lại nếu bạn không thắng, hoặc khấu trừ trực tiếp vào đơn hàng nếu thắng phiên.
                </Text>
              </View>

              {error ? (
                <View style={styles.errorBanner}>
                  <AlertCircle size={16} color={colors.dangerStrong} strokeWidth={1.5} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Text style={styles.sectionLabel}>Chọn thẻ thanh toán</Text>
              <SavedCardPicker
                cards={cards}
                selectedCardId={effectiveCardId}
                onSelect={(id) => {
                  setError(null);
                  setSelectedCardId(id);
                }}
                onAddCard={() => setIsAddCardOpen(true)}
                isLoading={cardsQuery.isLoading}
                isError={cardsQuery.isError}
                onRetry={() => {
                  void cardsQuery.refetch();
                }}
                disabled={createDepositMutation.isPending}
              />

              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (!effectiveCardId || createDepositMutation.isPending) &&
                    styles.submitButtonDisabled,
                ]}
                onPress={() => {
                  void handlePayDeposit();
                }}
                disabled={!effectiveCardId || createDepositMutation.isPending}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {createDepositMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.submitText}>
                    Xác nhận nộp cọc · {formatVnd(depositAmount)}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      <AddCardModal
        visible={isAddCardOpen}
        onClose={() => setIsAddCardOpen(false)}
        onAdded={(card) => {
          setSelectedCardId(card.id);
          setError(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 17,
    color: colors.ink,
  },
  closeButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.sm,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  summaryCard: {
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  summaryLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  amountTitle: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
  },
  amountValue: {
    fontFamily: fontFamily.monoBold,
    fontVariant: ['tabular-nums'],
    fontSize: 17,
    color: colors.primary,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.emeraldStrong,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  sectionLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.muted,
  },
  submitButton: {
    marginTop: spacing.xs,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.55,
  },
  submitText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.white,
  },
});

export default DepositPayModal;

