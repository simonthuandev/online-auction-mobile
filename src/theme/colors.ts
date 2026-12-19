/**
 * AuctionHub Color Palette — "Auction Trust" Design System aligned with Web docs/DESIGN.md.
 * Light mode only.
 */
export const colors = {
  // Canonical surfaces & text
  canvas: '#F8F9FF',
  surface: '#FFFFFF',
  surfaceLow: '#EFF4FF',
  surfaceContainer: '#E5EEFF',
  surfaceHigh: '#DCE8FF',
  ink: '#0F172A',
  muted: '#475569',
  subtle: '#64748B',
  hairline: '#E2E8F0',
  outline: '#CBD5E1',

  // Primary Royal Blue (CTAs, highlighted prices, active nav/tabs)
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  primaryContainer: '#DBEAFE',
  onPrimaryContainer: '#1E3A8A',

  // Danger / Live Red (ACTIVE badges, <60s countdown, unread dots, errors, destructive CTAs)
  danger: '#EF4444',
  dangerStrong: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  // Success Emerald
  emerald: '#10B981',
  emeraldStrong: '#047857',
  emeraldSoft: '#ECFDF5',
  emeraldBorder: '#A7F3D0',

  // Warning Amber
  amber: '#F59E0B',
  amberStrong: '#B45309',
  amberSoft: '#FFFBEB',
  amberBorder: '#FDE68A',

  // Neutral helpers
  inkSoft: '#E5EEFF',
  white: '#FFFFFF',

  // Temporary aliases for Stage 2 & Stage 3 files (removed in Phase 7)
  stone: '#EFF4FF',
  vermilion: '#DC2626',
  vermilionSoft: '#FEF2F2',
} as const;

export type ColorToken = keyof typeof colors;
