import type { Auction } from '../../../api/auction.api';
import { addVnd, compareVnd, formatVnd, isValidVnd, parseVnd, subtractVnd } from '../../../lib/money';
import { formatLocalTime } from '../../../lib/time';

export function multiplyVnd(amount: string, multiplier: number): string {
  try {
    const product = parseVnd(amount) * BigInt(Math.max(0, Math.floor(multiplier)));
    return product.toString();
  } catch {
    return '0';
  }
}

/**
 * Computes minimum valid bid amount using BigInt:
 * - No bids yet: startingPrice
 * - At least 1 bid: currentPrice + bidIncrement
 */
export function computeMinBidAmount(
  auction: Pick<Auction, 'startingPrice' | 'currentPrice' | 'bidIncrement'> | null | undefined,
  hasBids: boolean
): string {
  if (!auction) return '0';
  try {
    if (!hasBids) {
      return isValidVnd(auction.startingPrice) ? auction.startingPrice : '0';
    }
    return addVnd(auction.currentPrice ?? '0', auction.bidIncrement ?? '0');
  } catch {
    return auction.startingPrice ?? '0';
  }
}

/**
 * Computes quick-bid target amount for +1 / +2 / +5 steps using BigInt.
 */
export function computeStepBidAmount(
  auction: Pick<Auction, 'startingPrice' | 'currentPrice' | 'bidIncrement'> | null | undefined,
  hasBids: boolean,
  steps: number
): string {
  if (!auction) return '0';
  try {
    const base = hasBids ? auction.currentPrice : auction.startingPrice;
    const delta = multiplyVnd(auction.bidIncrement ?? '0', steps);
    return addVnd(base ?? '0', delta);
  } catch {
    return computeMinBidAmount(auction, hasBids);
  }
}

/**
 * Compact VND delta label for quick-bid buttons (e.g. "+500k", "+1tr", "+2,5tr").
 */
export function formatCompactVndDelta(amountStr: string): string {
  try {
    const val = parseVnd(amountStr);
    if (val >= 1_000_000n) {
      const millions = val / 1_000_000n;
      const remainder = (val % 1_000_000n) / 100_000n;
      if (remainder === 0n) {
        return `+${millions.toString()}tr`;
      }
      return `+${millions.toString()},${remainder.toString()}tr`;
    }
    if (val >= 1_000n) {
      const thousands = val / 1_000n;
      return `+${thousands.toString()}k`;
    }
    return `+${formatVnd(val)}`;
  } catch {
    return '+0 ₫';
  }
}

export function formatShortAuctionCode(id: string | null | undefined): string {
  if (!id || typeof id !== 'string') return '#AUC-N/A';
  const trimmed = id.trim();
  return `#AUC-${trimmed.slice(0, 6).toUpperCase()}`;
}

export function formatBidderDisplay(
  bidderId: string | null | undefined,
  currentUserId?: string | null,
  currentUserName?: string | null
): string {
  if (!bidderId) return 'Người tham gia';
  if (currentUserId && bidderId === currentUserId) {
    return currentUserName?.trim() ? `Bạn (${currentUserName.trim()})` : 'Bạn';
  }
  return `Người dùng #${bidderId.slice(0, 6).toUpperCase()}`;
}

export function formatBidTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return 'Chưa cập nhật';
  const date = new Date(isoString);
  const ms = date.getTime();
  if (Number.isNaN(ms)) return 'Chưa cập nhật';

  const diffMs = Date.now() - ms;
  if (diffMs < 0) return formatLocalTime(isoString);

  const diffSeconds = Math.floor(diffMs / 1000);
  if (diffSeconds < 60) return 'Vừa xong';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  return formatLocalTime(isoString);
}

/**
 * Steps a VND bid amount up or down by one `bidIncrement` using BigInt math.
 * Always clamps the result at or above `minBid`.
 */
export function stepBidAmountByDelta(
  currentAmount: string,
  minBid: string,
  increment: string,
  direction: 'inc' | 'dec'
): string {
  const safeMin = isValidVnd(minBid) ? minBid : '0';
  const safeInc = isValidVnd(increment) ? increment : '0';
  const validCurrent = isValidVnd(currentAmount) ? currentAmount : safeMin;

  try {
    if (direction === 'inc') {
      const base = compareVnd(validCurrent, safeMin) < 0 ? safeMin : validCurrent;
      return addVnd(base, safeInc);
    }

    if (compareVnd(validCurrent, safeMin) <= 0) {
      return safeMin;
    }

    const next = subtractVnd(validCurrent, safeInc);
    return compareVnd(next, safeMin) < 0 ? safeMin : next;
  } catch {
    return safeMin;
  }
}

/**
 * Strips non-digit characters and leading zeros from user numeric bid input.
 */
export function sanitizeVndDigits(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const stripped = digits.replace(/^0+/, '');
  return stripped || '0';
}

