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
import { AlertCircle, CheckCircle2, Gavel, Lock, LogIn } from 'lucide-react-native';
import type { Auction } from '../../../api/auction.api';
import type { AppApiError } from '../../../api/client';
import { generateIdempotencyKey } from '../../../lib/idempotency';
import { compareVnd, formatVnd, isValidVnd } from '../../../lib/money';
import { formatLocalTime, getRemainingMs } from '../../../lib/time';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  computeMinBidAmount,
  computeStepBidAmount,
  formatCompactVndDelta,
  multiplyVnd,
  sanitizeVndDigits,
} from '../utils/auctionHelper';

const QUICK_STEPS = [1, 2, 5] as const;

export interface BidBarProps {
  auction: Auction;
  hasBids: boolean;
  isLeading: boolean;
  isSubmitting: boolean;
  onSubmitBid: (amount: string, idempotencyKey: string) => Promise<void>;
  onRequireLogin: () => void;
}

export function BidBar({
  auction,
  hasBids,
  isLeading,
  isSubmitting,
  onSubmitBid,
  onRequireLogin,
}: BidBarProps) {
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);

  const minBid = useMemo(
    () => computeMinBidAmount(auction, hasBids),
    [auction, hasBids]
  );

  // Track user's custom typed or selected value relative to current minBid
  const [userDraft, setUserDraft] = useState<{ baseMin: string; amount: string }>({
    baseMin: minBid,
    amount: minBid,
  });
  const [inputFocused, setInputFocused] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);

  // Idempotency key: preserved on network retry for the same amount; reset when amount changes or completes
  const pendingAttemptRef = useRef<{ amount: string; key: string } | null>(null);

  // If server minBid advanced (e.g. someone else bid), automatically sync displayed bid up to new minBid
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
        // Business rejection: clear key so user gets a fresh key for the next adjusted bid
        pendingAttemptRef.current = null;
      }
      // Network/5xx timeout: keep pendingAttemptRef so tapping Retry reuses the same Idempotency-Key

      const message =
        apiErr?.status === 409
          ? apiErr.message || 'Giá đã thay đổi hoặc bạn đang dẫn đầu. Đang cập nhật lại giá mới.'
          : apiErr?.message || 'Không thể đặt giá lúc này. Vui lòng thử lại.';
      setBidError(message);
    }
  };

  // 1. Auction not ACTIVE (PENDING / ENDED / INITIALIZING / CANCELLED / time expired)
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
            <Lock size={16} color={colors.muted} strokeWidth={1.5} />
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
            <LogIn size={16} color={colors.white} strokeWidth={1.5} />
            <Text style={styles.loginBtnText}>Đăng nhập để đặt giá</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // 3. Seller cannot bid on their own auction (403)
  if (isSeller) {
    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.lockedWrap}>
          <View style={styles.lockedRow}>
            <Lock size={16} color={colors.amber} strokeWidth={1.5} />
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

  // 4. Admin role cannot bid per OpenAPI contract (only USER, SELLER)
  if (isAdmin) {
    return (
      <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
        <View style={styles.lockedWrap}>
          <View style={styles.lockedRow}>
            <Lock size={16} color={colors.muted} strokeWidth={1.5} />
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

  // 5. Active bidding cockpit (with Leading-Bidder Lock when isLeading === true)
  return (
    <SafeAreaView style={styles.safeFooter} edges={['bottom']}>
      <View style={styles.cockpit}>
        {isLeading ? (
          <View style={styles.leadingNotice}>
            <CheckCircle2 size={16} color={colors.emerald} strokeWidth={1.5} />
            <Text style={styles.leadingNoticeText}>
              Bạn đang dẫn đầu phiên — nút đặt giá tạm khóa để tránh đặt đè.
            </Text>
          </View>
        ) : null}

        {bidError ? (
          <View style={styles.errorBanner}>
            <AlertCircle size={15} color={colors.vermilion} strokeWidth={1.5} />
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

        {/* Bid amount input + primary CTA */}
        <View style={styles.actionRow}>
          <View
            style={[
              styles.amountBox,
              inputFocused && styles.amountBoxFocused,
              isLeading && styles.amountBoxDisabled,
            ]}
          >
            <Text style={styles.amountBoxLabel}>
              Mức giá đặt (tối thiểu {formatVnd(minBid)})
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
                placeholderTextColor={colors.muted}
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
                  size={16}
                  color={isLeading ? colors.muted : colors.white}
                  strokeWidth={1.5}
                />
                <Text
                  style={[
                    styles.bidButtonText,
                    isLeading && styles.bidButtonTextDisabled,
                  ]}
                  numberOfLines={1}
                >
                  {isLeading ? 'Đang dẫn đầu' : 'Đặt giá ngay'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeFooter: {
    backgroundColor: colors.surface,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.ink,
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
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  leadingNoticeText: {
    flex: 1,
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    lineHeight: 17,
    color: colors.emerald,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.vermilionSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.vermilion,
  },
  stepRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stepBtn: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.stone,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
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
    color: 'rgba(255, 255, 255, 0.85)',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  amountBox: {
    flex: 1,
    minHeight: 48,
    backgroundColor: colors.canvas,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  amountBoxFocused: {
    backgroundColor: colors.surface,
    borderColor: colors.ink,
  },
  amountBoxDisabled: {
    opacity: 0.65,
  },
  amountBoxLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 10,
    color: colors.muted,
  },
  amountPreview: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  amountInput: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    padding: 0,
    marginTop: 2,
  },
  bidButton: {
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.vermilion,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  bidButtonDisabled: {
    backgroundColor: colors.stone,
  },
  bidButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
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
    backgroundColor: colors.stone,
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
    fontSize: 13,
    color: colors.ink,
  },
  lockedDetail: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    lineHeight: 17,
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
    fontSize: 11,
    color: colors.muted,
  },
  guestMinPrice: {
    fontFamily: fontFamily.monoBold,
    fontSize: 15,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  loginBtn: {
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.vermilion,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  loginBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.white,
  },
});

export default BidBar;

