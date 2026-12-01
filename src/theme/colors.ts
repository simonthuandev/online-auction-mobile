/**
 * AuctionHub Color Palette — strictly aligned with docs/DESIGN.md.
 * Light mode only. Never use generic blue (#2563EB) or slate backgrounds.
 */
export const colors = {
  // 9 canonical semantic tokens
  canvas: '#F7F6F2',
  surface: '#FFFFFF',
  stone: '#EFECE6',
  ink: '#141413',
  muted: '#5C5C58',
  hairline: '#E2DFD7',
  vermilion: '#D9381E',
  emerald: '#15803D',
  amber: '#B45309',

  // Subtle 10% tints for status badges & highlights
  vermilionSoft: 'rgba(217, 56, 30, 0.10)',
  emeraldSoft: 'rgba(21, 128, 61, 0.10)',
  amberSoft: 'rgba(180, 83, 9, 0.10)',
  inkSoft: 'rgba(20, 20, 19, 0.08)',
  white: '#FFFFFF',
} as const;

export type ColorToken = keyof typeof colors;
