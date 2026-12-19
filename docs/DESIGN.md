# DESIGN.md — AuctionHub Mobile ("Auction Trust" Design System)

Canonical UI/UX specification for **AuctionHub Mobile** (`online-auction-mobile`), aligned with Web `docs/DESIGN.md` (**Auction Trust**) and optimized for one-handed mobile ergonomics.

---

## 1. Visual Theme & Atmosphere
- **Theme Name:** **Auction Trust**
- **Mood:** Trustworthy, high-clarity real-time auction marketplace with Royal Blue primary anchors (`#2563EB`), cool-tinted elevation (`#F8F9FF` → `#EFF4FF` → `#FFFFFF`), and decisive live/status contrast.
- **Surface Hierarchy:** Clean `#FFFFFF` cards (`radius.lg` `14px` / `radius.xl` `18px`) with crisp `1px` `#E2E8F0` borders, paired with `#EFF4FF` (`surfaceLow`) price wells, inputs, and metadata cells.
- **Light Mode Only:** No dark mode toggle.

---

## 2. Semantic Color Tokens (`src/theme/colors.ts`)

| Token | Hex | Role |
| --- | --- | --- |
| `canvas` | `#F8F9FF` | Primary screen canvas |
| `surface` | `#FFFFFF` | Cards, headers, bottom tab bar, bottom sheets |
| `surfaceLow` | `#EFF4FF` | Price wells, inputs, info tiles, segmented tracks |
| `surfaceContainer` | `#E5EEFF` | Skeletons, secondary pills, active chip containers |
| `ink` | `#0F172A` | Primary headings & body text |
| `muted` | `#475569` | Secondary labels & metadata |
| `subtle` | `#64748B` | Captions & placeholders |
| `hairline` | `#E2E8F0` | Structural `1px` borders |
| `outline` | `#CBD5E1` | Secondary button / control outlines |
| `primary` | `#2563EB` | Primary CTAs, highlighted prices, active tabs & links |
| `primaryHover` | `#1D4ED8` | Pressed primary state |
| `primaryContainer` | `#DBEAFE` | Active filter pills & badge containers |
| `onPrimaryContainer` | `#1E3A8A` | Text on `primaryContainer` / `surfaceLow` buttons |
| `danger` / `dangerStrong` | `#EF4444` / `#DC2626` | Live `ACTIVE` badges, `< 60s` timers, unread dots, validation errors, destructive buttons |
| `dangerSoft` / `dangerBorder` | `#FEF2F2` / `#FECACA` | Error banners & soft destructive pills |
| `emerald` / `emeraldStrong` | `#10B981` / `#047857` | Leading-bidder banner, `READY` / `PAID` badges, live green dot |
| `emeraldSoft` / `emeraldBorder` | `#ECFDF5` / `#A7F3D0` | Leading/success alert surfaces |
| `amber` / `amberStrong` | `#F59E0B` / `#B45309` | Pending / outbid warnings, hero countdown box |
| `amberSoft` / `amberBorder` | `#FFFBEB` / `#FDE68A` | Countdown hero container & pending warning surfaces |

> **Opaque Image Badges:** Never use transparent `rgba(...)` backgrounds for `<StatusBadge />` overlaid on product/auction photography; use `variant="solid"` with opaque hex colors.

---

## 3. Mobile Typography & Ergonomics
- **Sans (`Plus Jakarta Sans`):** `h1` (`24/30`), `h2` (`20/26`), `h3` (`17/23`), `body` (`15/22`), `caption` (`13/18`), `badge` (`12/15`).
- **Numeric / Live (`JetBrains Mono` + `tabular-nums`):** `priceLarge` (`28/34`), `priceMedium` (`18/24`), `mono` (`13/18`). Always keep `₫` on the same line next to the amount.
- **Touch Targets:** Minimum `46px × 46px` (`layout.minTouchTarget`). Persistent `KeyboardAvoidingView` + `SafeAreaView` on Auth & BidBar.
- **Natural Vietnamese Labels:** Never show raw uppercase database enums (`PENDING_PAYMENT`, `IN_AUCTION`, `COMPLETED`, `READY`) in user-facing UI.

---

## 4. Navigation & Key Mobile Patterns
- **MainTabNavigator (5 Tabs):** *Khám phá* (`Explore`), *Đấu giá* (`Auctions`), *Đơn hàng* (`Orders`), *Thông báo* (`Notifications` with `#EF4444` badge), *Hồ sơ* (`Profile`). Active tab tint: `#2563EB`; header dot: `#2563EB`.
- **Filters & Sort:** Compact search header + Filter/Sort Bottom Sheet modals + horizontally scrollable active filter chips.
- **Order Progress Stepper:** 3 MVP-aligned steps (*1. Thắng phiên → 2. Chờ thanh toán → 3. Đã thanh toán & Hoàn tất*, plus 2-step `CANCELLED` banner) synced with Web Option 1A.
- **Strict MVP Guardrails:** No fake metrics, escrow steps, Apple ID, VNeID/KYC/OTP, or Admin/Seller form screens in Mobile (`SellerOverviewScreen` remains read-only). `docs/design/*.html` remain untouched archival references.
