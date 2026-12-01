import type { TextStyle } from 'react-native';

/**
 * Typography tokens — strictly aligned with docs/DESIGN.md.
 * - Primary Sans: Plus Jakarta Sans (Vietnamese UI labels, headings, titles)
 * - Numeric & Live Data: JetBrains Mono with tabular-nums (VND prices, countdowns, IDs)
 */
export const fontFamily = {
  sansRegular: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  monoMedium: 'JetBrainsMono_500Medium',
  monoSemiBold: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const typography: Record<string, TextStyle> = {
  h1: {
    fontFamily: fontFamily.sansBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  h2: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  bodyMedium: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    lineHeight: 21,
  },
  bodySemiBold: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    lineHeight: 21,
  },
  caption: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 16,
  },
  badge: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
  priceLarge: {
    fontFamily: fontFamily.monoBold,
    fontSize: 24,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
  priceMedium: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  mono: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
};
