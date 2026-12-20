# Working Agreements & Architecture Rules — Online Auction Mobile

Repo: `online-auction-mobile`
Tech stack: **Expo SDK 58 (Managed Workflow) + React Native 0.88 + TypeScript + React Navigation v7 (Native Stack & Bottom Tabs) + StyleSheet (`src/theme/`) + TanStack Query v5 + Redux Toolkit + Axios + Socket.IO Client + Expo Secure Store + Lucide Icons + `react-native-toast-message` + `expo-image` + React Hook Form + Zod + `react-native-webview` + `expo-web-browser` + `expo-linking` + `expo-crypto` + `expo-image-picker`**.

---

## 1. Development & Verification Commands

```bash
npx expo start            # Khởi chạy Expo development server
npm run typecheck         # Kiểm tra kiểu TypeScript (tsc --noEmit) — BẮT BUỘC CHẠY XANH
npm run lint              # Kiểm tra quy chuẩn code (eslint .)
npm run contracts:sync    # Đọc contracts/openapi/*.json và sinh src/contracts/api.generated.ts
```

> [!IMPORTANT]
> - Dự án dùng **React Navigation** (Native Stack + Bottom Tabs), **KHÔNG DÙNG Expo Router**. Toàn bộ navigation nằm trong `src/navigation/` và màn hình nằm trong `src/features/<domain>/screens/`.
> - Mọi thay đổi code hoặc trước khi mở PR phải chạy xanh cả `npm run typecheck` và `npm run lint`.

---

## 2. Cấu trúc Thư mục Chuẩn (Feature-based)

```text
src/
├── api/                  # client.ts (Axios cấu hình với single-flight refresh mutex), *.api.ts
├── components/           # Shared Defensive UI (ErrorBoundary, EmptyState, ErrorState, StatusBadge, Skeleton, AppImage, AppToast, OfflineBanner)
├── contracts/            # api.generated.ts (sinh tự động từ contracts/openapi/*.json)
├── features/             # 7 domain: auth/, products/, auctions/, orders/, payments/, notifications/, seller/
│   └── <domain>/         # components/, hooks/, mocks/, screens/
├── lib/                  # Helper lõi: money.ts (BigInt), time.ts (UTC), idempotency.ts (UUID), socket.ts, queryClient.ts
├── navigation/           # RootNavigator.tsx (AuthStack, MainTabs 5 tab, DetailScreens), linking.ts, types.ts
├── storage/              # tokenStorage.ts (Lưu accessToken, refreshToken bằng expo-secure-store)
├── store/                # Redux Toolkit: authSlice.ts, uiSlice.ts
└── theme/                # colors.ts, typography.ts, tokens.ts (bám sát docs/DESIGN.md)
```

---

## 3. Quy chuẩn Giao diện & Design System (`docs/DESIGN.md`)

1. **Styling & Tokens:** Dùng `StyleSheet.create` kết hợp token từ `src/theme/` (`colors`, `fontFamily`, `typography`, `spacing`, `radius`, `layout`).
2. **Bảng màu "Auction Trust" (Light Mode Only):**
   - Nền chính `canvas` (`#F8F9FF`), card/header `surface` (`#FFFFFF`), ô giá & input `surfaceLow` (`#EFF4FF`), viền `1px` `hairline` (`#E2E8F0`), chữ chính `ink` (`#0F172A`), chữ phụ `muted` (`#475569`), màu chủ đạo `primary` (`#2563EB`), trạng thái live/cảnh báo gấp/lỗi `dangerStrong` (`#DC2626` / `danger`: `#EF4444`), thành công `emeraldStrong` (`#047857`), chờ xử lý `amberStrong` (`#B45309`).
   - Dùng nền hex đặc cho badge trạng thái (tránh `rgba` trong suốt khi đè trên ảnh) và không thêm Dark Mode toggle.
3. **Typography & Icons:**
   - Dùng `PlusJakartaSans_*` cho văn bản tiếng Việt; bắt buộc dùng `JetBrainsMono_*` + `tabular-nums` cho tiền VND, đồng hồ đếm ngược và ID.
   - Dùng `lucide-react-native` (`strokeWidth={1.5}`), **CẤM** dùng Emoji làm icon UI.
4. **Thông báo & Nhãn trạng thái:**
   - Dùng `showToast()` từ `src/components/AppToast.tsx` (`react-native-toast-message`) cho feedback và In-App Banner (`notification:new`).
   - Dùng `<StatusBadge domain="..." value={...} />` để hiển thị nhãn tiếng Việt tự nhiên, **CẤM** hiển thị enum tiếng Anh thô (`PENDING_PAYMENT`, `IN_AUCTION`...).

---

## 4. Quy chuẩn Lập trình Phòng thủ & Độc lập Backend (BẮT BUỘC)

Ứng dụng Mobile phải hoạt động ổn định, **tuyệt đối không bị văng app (zero-crash)** ngay cả khi Backend chưa bật, điện thoại mất mạng hoặc API trả dữ liệu rỗng:

1. **Null Safety & Safe Navigation:**
   - Luôn dùng Optional Chaining (`?.`) và Nullish Coalescing (`??`) cho mọi dữ liệu API.
   - Text fallback: `item.title ?? 'Chưa có tiêu đề'`, `user.name ?? 'Người dùng'`, `product.description || 'Chưa có mô tả'`.
   - List fallback: `(data?.items ?? [])`. Dùng `FlatList` với prop `ListEmptyComponent` hiển thị `<EmptyState />` với thông điệp: *"Không có dữ liệu"* hoặc *"Chưa có sản phẩm nào"*.
   - Money: `formatVnd(price ?? '0')` hoặc `"0 ₫"`.
   - Date: `time ? formatLocalTime(time) : 'Chưa cập nhật'`.
   - Image fallback: Dùng `<AppImage uri={...} />` (`expo-image`) để tự động fallback an toàn khi URL là `null` hoặc lỗi tải ảnh.
2. **Chuẩn hóa 4 trạng thái giao diện:**
   - **Loading:** `<Skeleton />` / `<CardSkeleton />` hoặc `ActivityIndicator`.
   - **Empty:** `<EmptyState />` trong `ListEmptyComponent`.
   - **Error / Offline:** Hiển thị `<ErrorState onRetry={refetch} />` khi gặp lỗi mạng (`ERR_NETWORK`, timeout) hoặc lỗi server. Không throw unhandled error.
   - **Success:** Render dữ liệu với đầy đủ các fallback.
3. **UX & OS Phản hồi:**
   - Gắn `RefreshControl` cho mọi `FlatList` để người dùng có thể kéo làm mới (Pull-to-Refresh).
   - Thanh đặt giá phòng đấu giá phải bọc trong `KeyboardAvoidingView` (`behavior="padding"` trên iOS) + `SafeAreaView` để không bị bàn phím che nút bấm.
   - Kích hoạt `Haptics.notificationAsync(Success)` khi bid thành công và `Warning` khi bị vượt giá (`OUTBID`).
   - Lắng nghe `AppState` (`background -> active`) và `NetInfo` để tự kết nối lại Socket và refetch dữ liệu REST.

---

## 5. Ràng buộc Nghiệp vụ & Khớp Hợp đồng Backend

1. **Lưu Token Xác thực:**
   - Bắt buộc dùng `src/storage/tokenStorage.ts` (**`expo-secure-store`**). **CẤM DÙNG `AsyncStorage`** để lưu `accessToken` và `refreshToken`.
2. **Vai trò người dùng (`UserRole`):**
   - Khớp hợp đồng `contracts/openapi/auth.json`: `'USER' | 'SELLER' | 'ADMIN'` (không dùng `'BUYER'`).
3. **Tiền tệ VND (BigInt):**
   - Tiền tệ là chuỗi số nguyên VND (`string`), không dùng `number` JS.
   - Mọi tính toán cộng bước giá, so sánh giá dùng `src/lib/money.ts`.
4. **Thời gian ISO UTC:**
   - Backend lưu và trả ISO UTC. Mọi input gửi lên BE phải đổi qua `.toISOString()`.
5. **Idempotency-Key:**
   - Bắt buộc gắn header `Idempotency-Key` (UUID v4) cho `POST /api/auctions/{id}/bids`, `POST /api/payments`.
6. **Đăng xuất (`POST /api/auth/logout`):**
   - Phải gửi body `{ refreshToken: string }` trước khi xóa token trong `tokenStorage`, clear Redux auth (`clearAuth()`), ngắt sockets (`disconnectSockets()`) và xóa cache (`queryClient.clear()`).
7. **Socket kết nối thẳng & Quyền Guest:**
   - Android Emulator: `http://10.0.2.2:8080` (REST), `http://10.0.2.2:3003/auctions` (Socket Auction), `http://10.0.2.2:3006/notifications` (Socket Notif).
   - iOS Simulator: `http://localhost:8080`, `http://localhost:3003/auctions`, `http://localhost:3006/notifications`.
   - Thiết bị Android thật qua `adb reverse` (khuyên dùng cho Expo Go): forward đủ 5 port (`8080`, `3003`, `3006`, `8081`, `5173`) rồi dùng `http://localhost:...`.
   - Thiết bị thật qua LAN Wi-Fi: Dùng IP mạng LAN của máy chạy backend (`http://192.168.x.x:PORT`).
   - `auctionSocket` cho phép kết nối guest read-only; **`notifSocket` bắt buộc có `accessToken`**, tuyệt đối không connect khi chưa đăng nhập.
8. **Người dẫn đầu đấu giá:**
   - Schema `Auction` trả trực tiếp `leadingBidderId: string | null`. FE ưu tiên xác định người dẫn đầu theo thứ tự: `realtimeLeader` (từ event `auction:bid_updated` mang `newBidderId`) → `auction.leadingBidderId` → `bids[0]?.bidderId` từ `GET /api/auctions/{id}/bids`. Nếu trùng user hiện tại thì khóa nút bid và hiển thị nhãn đang dẫn đầu.

---

## 6. Quy tắc Git & Pull Request

- Branch naming: `feat/<scope>/<issue>-<slug>` (ví dụ: `feat/auction/MOB-AUC-01-realtime-room`).
- Commit message: Tuân theo Conventional Commits (`feat: ...`, `fix: ...`, `chore: ...`).
- **Merge trực tiếp vào nhánh `main`** qua Pull Request (dự án không dùng nhánh `dev`).
