import { parseVnd } from '../../../lib/money';

/**
 * 4-tier deposit policy (v0.3) — must stay in sync with backend.
 * Backend is the source of truth (`depositRateBps`, `depositAmount` on Auction);
 * these helpers are only used as a display fallback.
 */
const TIERS: { below: bigint | null; bps: number }[] = [
  { below: 10_000_000n, bps: 500 },
  { below: 50_000_000n, bps: 1000 },
  { below: 150_000_000n, bps: 1500 },
  { below: null, bps: 2000 },
];

export function computeDepositRateBps(startingPrice: string | null | undefined): number {
  try {
    const price = parseVnd(startingPrice ?? '0');
    for (const tier of TIERS) {
      if (tier.below === null || price < tier.below) {
        return tier.bps;
      }
    }
  } catch {
    // ignore invalid input
  }
  return 0;
}

/** depositAmount = ceil(startingPrice * bps / 10000) using BigInt integer VND. */
export function computeDepositAmount(
  startingPrice: string | null | undefined,
  bps: number
): string {
  try {
    if (!Number.isSafeInteger(bps) || bps <= 0) return '0';
    const price = parseVnd(startingPrice ?? '0');
    return ((price * BigInt(bps) + 9999n) / 10000n).toString();
  } catch {
    return '0';
  }
}

/** Formats bps as a percentage label without floats, e.g. 1500 -> "15%", 1250 -> "12,5%". */
export function formatDepositRate(bps: number | null | undefined): string {
  if (typeof bps !== 'number' || !Number.isSafeInteger(bps) || bps <= 0) {
    return '0%';
  }
  const whole = Math.trunc(bps / 100);
  const fraction = bps % 100;
  if (fraction === 0) return `${whole}%`;
  const fractionLabel = String(fraction).padStart(2, '0').replace(/0+$/, '');
  return `${whole},${fractionLabel}%`;
}

/** Formats seconds as natural Vietnamese duration, e.g. 120 -> "2 phút", 90 -> "1 phút 30 giây". */
export function formatSecondsLabel(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '0 giây';
  }
  const total = Math.trunc(seconds);
  const minutes = Math.trunc(total / 60);
  const rest = total % 60;
  if (minutes === 0) return `${rest} giây`;
  if (rest === 0) return `${minutes} phút`;
  return `${minutes} phút ${rest} giây`;
}

