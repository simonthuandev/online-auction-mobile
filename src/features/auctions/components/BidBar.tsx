import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  CheckCircle2,
  Gavel,
  Lock,
  LogIn,
  Minus,
  Plus,
  Wallet,
} from 'lucide-react-native';
import type { Auction } from '../../../api/auction.api';
import type { AppApiError } from '../../../api/client';
import { generateIdempotencyKey } from '../../../lib/idempotency';
import { compareVnd, formatVnd, isValidVnd } from '../../../lib/money';
import { formatLocalTime, getRemainingMs } from '../../../lib/time';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { isDepositRequiredError } from '../hooks/useAuctions';
import {
  computeMinBidAmount,
  computeStepBidAmount,
  formatCompactVndDelta,
  multiplyVnd,
  sanitizeVndDigits,
  stepBidAmountByDelta,
} from '../utils/auctionHelper';

const QUICK_STEPS = [1, 2, 5] as const;

export interface BidBarProps {
  auction: Auction;
  hasBids: boolean;
  isLeading: boolean;
  isSubmitting: boolean;
  requiresDeposit?: boolean;
  hasDeposit?: boolean;
  depositAmount?: string;
  onOpenDepositModal?: () => void;
  onDepositRequiredError?: () => void;
  onSubmitBid: (amount: string, idempotencyKey: string) => Promise<void>;
  onRequireLogin: () => void;
}

export function BidBar({
  auction,
  hasBids,
  isLeading,
  isSubmitting,
  requiresDeposit = false,
  hasDeposit = true,
  depositAmount,
  onOpenDepositModal,
  onDepositRequiredError,
  onSubmitBid,
  onRequireLogin,
}: BidBarProps) {
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);

  const minBid = useMemo(
    () => computeMinBidAmount(auction, hasBids),
    [auction, hasBids]
  );

  const [userDraft, setUserDraft] = useState<{ baseMin: string; amount: string }>({
    baseMin: minBid,
    amount: minBid,
  });
  const [inputFocused, setInputFocused] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);

  const pendingAttemptRef = useRef<{ amount: string; key: string } | null>(null);

  const effectiveAmount = useMemo(() => {
    if (userDraft.baseMin === minBid) {
      return userDraft.amount;
    }
    try {
      if (isValidVnd(userDraft.amount) && compareVnd(userDraft.amount, minBid) >= 0) {
        return userDraft.amount;
      }
    } catch {
      // fallback to minBid
    }
    return minBid;
  }, [minBid, userDraft]);

  const isAtOrBelowMin = useMemo(() => {
    try {
      return !isValidVnd(effectiveAmount) || compareVnd(effectiveAmount, minBid) <= 0;
    } catch {
      return true;
    }
  }, [effectiveAmount, minBid]);

  const isSeller = Boolean(user?.id && auction.sellerId === user.id);
  const isAdmin = user?.role === 'ADMIN';
  const isTimeOver = auction.status === 'ACTIVE' && getRemainingMs(auction.endTime) <= 0;
  const isAuctionActive = auction.status === 'ACTIVE' && !isTimeOver;

  const setSelectedAmount = (nextAmount: string) => {
    setBidError(null);
    if (pendingAttemptRef.current && pendingAttemptRef.current.amount !== nextAmount) {
      pendingAttemptRef.current = null;
    }
    setUserDraft({ baseMin: minBid, amount: nextAmount });
  };

  const handleStepDelta = (direction: 'inc' | 'dec') => {
    if (isLeading || isSubmitting) return;
    const next = stepBidAmountByDelta(
      effectiveAmount,
      minBid,
      auction.bidIncrement ?? '0',
      direction
    );
    setSelectedAmount(next);
  };

  const handlePlaceBid = async () => {
    if (isSubmitting || isLeading || !isAuctionActive) {
      return;
    }

    const cleaned = sanitizeVndDigits(effectiveAmount);
    if (!cleaned || !isValidVnd(cleaned)) {
      setBidError('Vui lòng nhập mức giá VND hợp lệ (số nguyên dương).');
      return;
    }

    if (compareVnd(cleaned, minBid) < 0) {
      setBidError(`Mức giá tối thiểu hiện tại là ${formatVnd(minBid)}.`);
      return;
    }

    setBidError(null);

    let key = pendingAttemptRef.current?.amount === cleaned ? pendingAttemptRef.current.key : '';
    if (!key) {
      key = generateIdempotencyKey();
      pendingAttemptRef.current = { amount: cleaned, key };
    }

    try {
      await onSubmitBid(cleaned, key);
      pendingAttemptRef.current = null;
    } catch (err) {
      const apiErr = err as AppApiError | undefined;
      const isBusinessError =
        apiErr?.status === 400 ||
        apiErr?.status === 401 ||
        apiErr?.status === 403 ||
        apiErr?.status === 409;

      if (isBusinessError) {
        pendingAttemptRef.current = null;
      }

      if (isDepositRequiredError(apiErr)) {
        setBidError('Phiên này yêu cầu nộp cọc trước khi đặt giá.');
        onDepositRequiredError?.();
        return;
      }

      const message =
        apiErr?.status === 409
          ? apiErr.message || 'Giá đã thay đổi hoặc bạn đang dẫn đầu. Đang cập nhật lại giá mới.'
          : apiErr?.message || 'Không thể đặt giá lúc này. Vui lòng thử lại.';
      setBidError(message);
    }
  };

  // 1. Auction not ACTIVE
  if (!isAuctionActive) {
    let bannerTitle = 'Phiên đấu giá đã đóng';
    let bannerDetail = 'Không thể đặt giá ở thời điểm này.';

    if (auction.status === 'PENDING') {
      bannerTitle = 'Phiên đấu giá sắp mở';
      bannerDetail = `Bắt đầu lúc ${formatLocalTime(auction.startTime)}`;
    } else if (auction.status === 'INITIALIZING') {
      bannerTitle = 'Đang khởi tạo phiên';
      bannerDetail = 'Hệ thống đang xác nhận sản phẩm, vui lòng chờ giây lát.';
    } else if (auction.status === 'CANCELLED') {
      bannerTitle = 'Phiên đấu giá đã bị hủy';
      bannerDetail = 'Phiên đấu giá bị hủy do không thể giữ sản phẩm hoặc xảy ra xung đột.';
    } else if (auction.status === 'ENDED' || isTimeOver) {
      const wonByMe = Boolean(user?.id && auction.winnerId === user.id);
      bannerTitle = wonByMe ? 'Chúc mừng! Bạn đã thắng phiên này' : 'Phiên đấu giá đã kết thúc';
      bannerDetail = auction.finalPrice
        ? `Giá chốt cuối cùng: ${formatVnd(auction.finalPrice)}`
        : 'Phiên kết thúc không có lượt đặt giá thành công.';
    }

    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.lockedWrap}>
          <View style={styles.lockedRow}>
            <Lock size={16} color={colors.muted} strokeWidth={1.7} />
            <View style={styles.lockedTextCol}>
              <Text style={styles.lockedTitle}>{bannerTitle}</Text>
              <Text style={styles.lockedDetail}>{bannerDetail}</Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // 2. Guest user -> prompt login
  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.guestWrap}>
          <View style={styles.guestTextCol}>
            <Text style={styles.guestLabel}>Mức giá tối thiểu</Text>
            <Text style={styles.guestMinPrice}>{formatVnd(minBid)}</Text>
          </View>
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={onRequireLogin}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <LogIn size={16} color={colors.white} strokeWidth={1.8} />
            <Text style={styles.loginBtnText}>Đăng nhập để đặt giá</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // 3. Seller cannot bid on their own auction
  if (isSeller) {
    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.lockedWrap}>
          <View style={styles.lockedRowWarn}>
            <Lock size={16} color={colors.amberStrong} strokeWidth={1.8} />
            <View style={styles.lockedTextCol}>
              <Text style={styles.lockedTitle}>Bạn là người bán phiên này</Text>
              <Text style={styles.lockedDetail}>
                Người bán không thể tự đặt giá cho sản phẩm của mình.
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // 4. Admin cannot bid
  if (isAdmin) {
    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.lockedWrap}>
          <View style={styles.lockedRow}>
            <Lock size={16} color={colors.muted} strokeWidth={1.7} />
            <View style={styles.lockedTextCol}>
              <Text style={styles.lockedTitle}>Tài khoản Quản trị viên</Text>
              <Text style={styles.lockedDetail}>
                Chỉ tài khoản Thành viên hoặc Người bán mới có thể đặt giá.
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // 4b. Deposit required but not yet held -> lock bid & prompt deposit
  if (requiresDeposit && !hasDeposit) {
    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.guestWrap}>
          <View style={styles.guestTextCol}>
            <Text style={styles.guestLabel}>Yêu cầu đặt cọc</Text>
            <Text style={styles.guestMinPrice}>{formatVnd(depositAmount ?? '0')}</Text>
          </View>
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={onOpenDepositModal}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Wallet size={16} color={colors.white} strokeWidth={1.8} />
            <Text style={styles.loginBtnText}>Nộp cọc để mở khóa đấu giá</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // 5. Active bidding cockpit with +/- BigInt stepper
  return (
    <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
      <View style={styles.cockpit}>
        {isLeading ? (
          <View style={styles.leadingNotice}>
            <CheckCircle2 size={16} color={colors.emeraldStrong} strokeWidth={1.8} />
            <Text style={styles.leadingNoticeText}>
              Bạn đang dẫn đầu phiên — nút đặt giá tạm khóa để tránh đặt đè.
            </Text>
          </View>
        ) : null}

        {bidError ? (
          <View style={styles.errorBanner}>
            <AlertCircle size={15} color={colors.dangerStrong} strokeWidth={1.8} />
            <Text style={styles.errorText}>{bidError}</Text>
          </View>
        ) : null}

        {/* Quick step buttons (+1 / +2 / +5 increments) */}
        <View style={styles.stepRow}>
          {QUICK_STEPS.map((steps) => {
            const targetAmount = computeStepBidAmount(auction, hasBids, steps);
            const deltaAmount = multiplyVnd(auction.bidIncrement ?? '0', steps);
            const isSelected = !isLeading && effectiveAmount === targetAmount;

            return (
              <TouchableOpacity
                key={steps}
                style={[
                  styles.stepBtn,
                  isSelected && styles.stepBtnActive,
                  isLeading && styles.stepBtnDisabled,
                ]}
                onPress={() => setSelectedAmount(targetAmount)}
                disabled={isLeading || isSubmitting}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={[styles.stepLabel, isSelected && styles.stepLabelActive]}>
                  +{steps} bước
                </Text>
                <Text
                  style={[styles.stepDelta, isSelected && styles.stepDeltaActive]}
                  numberOfLines={1}
                >
                  {formatCompactVndDelta(deltaAmount)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* - / Amount Input / + Stepper Row */}
        <View style={styles.stepperRow}>
          <TouchableOpacity
            style={[
              styles.stepperBtn,
              (isLeading || isSubmitting || isAtOrBelowMin) &&
                styles.stepperBtnDisabled,
            ]}
            onPress={() => handleStepDelta('dec')}
            disabled={isLeading || isSubmitting || isAtOrBelowMin}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Giảm 1 bước giá"
          >
            <Minus
              size={18}
              color={
                isLeading || isSubmitting || isAtOrBelowMin
                  ? colors.outline
                  : colors.ink
              }
              strokeWidth={2.2}
            />
          </TouchableOpacity>

          <View
            style={[
              styles.amountBox,
              inputFocused && styles.amountBoxFocused,
              isLeading && styles.amountBoxDisabled,
            ]}
          >
            <Text style={styles.amountBoxLabel} numberOfLines={1}>
              Tối thiểu {formatVnd(minBid)}
            </Text>
            {inputFocused ? (
              <TextInput
                value={effectiveAmount}
                onChangeText={(raw) => setSelectedAmount(sanitizeVndDigits(raw))}
                onBlur={() => setInputFocused(false)}
                keyboardType="number-pad"
                returnKeyType="done"
                editable={!isLeading && !isSubmitting}
                autoFocus
                style={styles.amountInput}
                placeholder={minBid}
                placeholderTextColor={colors.subtle}
              />
            ) : (
              <TouchableOpacity
                onPress={() => {
                  if (!isLeading && !isSubmitting) {
                    setInputFocused(true);
                  }
                }}
                activeOpacity={0.8}
                disabled={isLeading || isSubmitting}
              >
                <Text style={styles.amountPreview} numberOfLines={1}>
                  {formatVnd(effectiveAmount || minBid)}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.stepperBtn,
              (isLeading || isSubmitting) && styles.stepperBtnDisabled,
            ]}
            onPress={() => handleStepDelta('inc')}
            disabled={isLeading || isSubmitting}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Tăng 1 bước giá"
          >
            <Plus
              size={18}
              color={isLeading || isSubmitting ? colors.outline : colors.primary}
              strokeWidth={2.2}
            />
          </TouchableOpacity>
        </View>

        {/* Full-width primary Place Bid CTA */}
        <TouchableOpacity
          style={[
            styles.bidButton,
            (isLeading || isSubmitting) && styles.bidButtonDisabled,
          ]}
          onPress={() => {
            void handlePlaceBid();
          }}
          disabled={isLeading || isSubmitting}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Gavel
                size={17}
                color={isLeading ? colors.muted : colors.white}
                strokeWidth={1.9}
              />
              <Text
                style={[
                  styles.bidButtonText,
                  isLeading && styles.bidButtonTextDisabled,
                ]}
                numberOfLines={1}
              >
                {isLeading
                  ? 'Bạn đang dẫn đầu'
                  : `Đặt giá ngay · ${formatVnd(effectiveAmount || minBid)}`}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeFooter: {
    backgroundColor: colors.surface,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
  },
  cockpit: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  leadingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  leadingNoticeText: {
    flex: 1,
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    lineHeight: 17,
    color: colors.emeraldStrong,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.dangerStrong,
  },
  stepRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stepBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepBtnDisabled: {
    opacity: 0.5,
  },
  stepLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.ink,
  },
  stepLabelActive: {
    color: colors.white,
  },
  stepDelta: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 11,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  stepDeltaActive: {
    color: colors.primaryContainer,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnDisabled: {
    opacity: 0.5,
  },
  amountBox: {
    flex: 1,
    minHeight: 48,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountBoxFocused: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
  },
  amountBoxDisabled: {
    opacity: 0.65,
  },
  amountBoxLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 11,
    color: colors.muted,
  },
  amountPreview: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  amountInput: {
    width: '100%',
    textAlign: 'center',
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    padding: 0,
    marginTop: 1,
  },
  bidButton: {
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  bidButtonDisabled: {
    backgroundColor: colors.surfaceContainer,
  },
  bidButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 15,
    color: colors.white,
  },
  bidButtonTextDisabled: {
    color: colors.muted,
  },
  lockedWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  lockedRowWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.amberSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.amberBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  lockedTextCol: {
    flex: 1,
    gap: 2,
  },
  lockedTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  lockedDetail: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  guestWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  guestTextCol: {
    flex: 1,
    gap: 2,
  },
  guestLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  guestMinPrice: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  loginBtn: {
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    flexShrink: 0,
  },
  loginBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
});

export default BidBar;
