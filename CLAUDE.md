# CLAUDE.md — Online Auction Mobile

Mobile app for Online Auction platform built with Expo SDK 58 (Managed Workflow), React Native 0.88, TypeScript, React Navigation v7, TanStack Query v5, Redux Toolkit, Axios, Socket.IO, Expo Secure Store, Lucide Icons, `react-native-toast-message`, and `expo-image`.

## Commands

```bash
npx expo start            # Start Expo dev server
npm run typecheck         # TypeScript check (tsc --noEmit) - MUST PASS
npm run lint              # ESLint check (eslint .)
npm run contracts:sync    # Sync contracts and generate src/contracts/api.generated.ts
```

## Architecture & Code Organization

- **Navigation:** React Navigation v7 in `src/navigation/` (Native Stack + Bottom Tabs). **DO NOT use Expo Router**.
- **Features:** Feature-based modules in `src/features/{auth,products,auctions,orders,payments,notifications}/` (`components/`, `hooks/`, `mocks/`, `screens/`).
- **Shared UI & Theme:** `src/components/` (`ErrorBoundary`, `EmptyState`, `ErrorState`, `StatusBadge`, `Skeleton`, `AppImage`, `AppToast`, `OfflineBanner`) and `src/theme/` (AuctionHub colors & typography from `docs/DESIGN.md`).
- **Storage:** `src/storage/tokenStorage.ts` uses `expo-secure-store`. Never use `AsyncStorage` for auth tokens.
- **Core API & Interceptors:** `src/api/client.ts` contains Axios with single-flight refresh token mutex and Vietnamese error fallbacks.
- **Contracts:** Generated types in `src/contracts/api.generated.ts`. Never edit generated files by hand. User roles are `'USER' | 'SELLER' | 'ADMIN'`.

## Critical Rules

1. **Design System (`docs/DESIGN.md`):**
   - Use `StyleSheet` + `src/theme/` tokens (`#F7F6F2` canvas, `#FFFFFF` surface, `#E2DFD7` 1px hairline border, `#141413` ink, `#D9381E` vermilion). Light Mode only.
   - Never use `#2563EB`, heavy drop shadows, raw uppercase backend enums in UI (use `StatusBadge`), or emojis as UI icons (use `lucide-react-native`).
   - Use `JetBrainsMono_*` with `tabular-nums` for VND amounts, countdowns, and IDs.
2. **Defensive Coding & Zero-Crash:**
   - Always use optional chaining (`?.`) and nullish coalescing (`??`) on API responses.
   - Use `<EmptyState />` in `FlatList` `ListEmptyComponent`, `<ErrorState onRetry={refetch} />` on failures, and `<AppImage />` for image fallbacks.
   - Use `showToast()` (`src/components/AppToast.tsx`) for toast feedback and in-app notification banners.
3. **Mobile UX & OS Lifecycle:**
   - Use `RefreshControl` on `FlatList` for pull-to-refresh.
   - Bid action bar must use `KeyboardAvoidingView` + `SafeAreaView` so the keyboard never obscures the bid button.
   - Haptics: trigger `Haptics.notificationAsync(Success)` on bid success, `Warning` on outbid.
   - Reconnect: `setupSocketAutoReconnect` + `setupReactQueryManagers` listen to `AppState` and `NetInfo`; `notifSocket` only connects when `accessToken` exists.
4. **Money & Time:**
   - Money is integer string VND (`BigInt` via `src/lib/money.ts`). Never use JS floats for money.
   - Dates are ISO UTC strings. Convert to local time using `src/lib/time.ts`.
5. **Backend Addresses:**
   - Android Emulator: `http://10.0.2.2:8080` (REST), `:3003/auctions`, `:3006/notifications`.
   - iOS Simulator: `http://localhost:8080`, `:3003/auctions`, `:3006/notifications`.
   - Physical device: Local network LAN IP (`http://192.168.x.x:PORT`).
6. **Git Workflow:**
   - Branch: `feat/<scope>/<issue>-<slug>`.
   - Always merge directly to `main` via PR (no `dev` branch).
   - Ensure `npm run typecheck` and `npm run lint` pass cleanly before submitting PR.
