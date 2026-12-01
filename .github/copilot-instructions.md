# GitHub Copilot Instructions — Online Auction Mobile

You are an expert React Native and TypeScript engineer working on `online-auction-mobile`.

## Technology Stack
- Expo SDK 58 (Managed Workflow), React Native 0.88, TypeScript
- Navigation: React Navigation v7 (Native Stack + Bottom Tabs) — **Do NOT use Expo Router**
- Styling & Design System: `StyleSheet` + `src/theme/` tokens aligned with `docs/DESIGN.md` (`Plus Jakarta Sans`, `JetBrains Mono`, 9 AuctionHub colors)
- Icons, Images & Toast: `lucide-react-native`, `expo-image` (`AppImage`), `react-native-toast-message` (`showToast`)
- Storage: `expo-secure-store` for tokens (`src/storage/tokenStorage.ts`) — **Never use AsyncStorage**
- State: TanStack Query v5 (server state), Redux Toolkit (client state: `auth` with role `'USER' | 'SELLER' | 'ADMIN'`, `ui`)
- Network: Axios (`src/api/client.ts`), Socket.io client (`src/lib/socket.ts`)
- Validation: React Hook Form + `@hookform/resolvers` + Zod

## Code Generation Guidelines

1. **Feature-Based Layout & Shared UI:**
   - Place domain code under `src/features/{auth,products,auctions,orders,payments,notifications}/` (`components/`, `hooks/`, `mocks/`, `screens/`).
   - Reuse shared components from `src/components/`: `EmptyState`, `ErrorState`, `ErrorBoundary`, `StatusBadge`, `Skeleton`, `AppImage`, `AppToast` (`showToast`), `OfflineBanner`.

2. **Design System Compliance (`docs/DESIGN.md`):**
   - Light Mode Only; never use `#2563EB`, drop shadows on cards, raw database enums in UI, or emojis as icons.
   - Use `JetBrainsMono_*` with `tabular-nums` for VND currency, countdown timers, and IDs.

3. **Defensive UI & Zero Crash:**
   - Always assume backend response fields can be `null` or `undefined`.
   - Strict usage of `?.` and `??`:
     - Text: `item.title ?? 'Chưa có tiêu đề'`, `user.name ?? 'Người dùng'`.
     - Money: `formatVnd(price ?? '0')` or `"0 ₫"`.
     - Dates: check `time ? formatLocalTime(time) : 'Chưa cập nhật'`.
     - Images: use `<AppImage uri={...} />`.
   - For lists, use `FlatList` with `ListEmptyComponent={<EmptyState />}`.
   - When network fails, show `<ErrorState onRetry={refetch} />`; never crash the app.

4. **Mobile UX Best Practices:**
   - Wrap inputs/forms with `KeyboardAvoidingView` (`behavior="padding"` on iOS) and `SafeAreaView`.
   - Enable Pull-to-Refresh with `RefreshControl` on scrollable lists.
   - Use `expo-haptics` for tactile feedback on key actions (e.g. bid success, outbid).
   - `notifSocket` must only connect when authenticated (`accessToken` exists); `auctionSocket` supports guest read-only mode.

5. **Money and Calculations:**
   - Money values are integer strings in VND.
   - Never use JavaScript `number` arithmetic for money. Use `src/lib/money.ts` (`BigInt`).

6. **Network Configuration:**
   - Android Emulator uses `10.0.2.2:PORT` instead of `localhost:PORT`.
   - REST gateway: port `8080`.
   - Sockets connect directly to port `3003` (`/auctions`) and port `3006` (`/notifications`).

7. **Types and Contracts:**
   - Import types from `src/contracts/api.generated.ts`.
   - Attach `Idempotency-Key` header (UUID v4) for bid and payment POST requests.
