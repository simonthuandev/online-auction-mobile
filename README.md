# Online Auction Mobile Application (React Native / Expo)

Ứng dụng di động Đấu Giá Trực Tuyến (**AuctionHub Mobile**) được phát triển bằng React Native với Expo Managed Workflow (SDK 58), phục vụ nền tảng iOS & Android.

Dự án này là đầu ra của issue **[FE-PLAT-02]** (Checkpoint FD1 chuẩn hóa) dành cho TV3 theo tài liệu [docs/online-auction-frontend-plan.md](docs/online-auction-frontend-plan.md).

---

## 1. Công nghệ & Thư viện cốt lõi (Tech Stack)

- **Framework**: Expo SDK 58, React Native 0.88, React 19, TypeScript (Strict)
- **Navigation**: React Navigation v7 (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`) — không dùng Expo Router
- **Styling & Design System**: `StyleSheet` + token chuẩn hóa trong `src/theme/` theo [docs/DESIGN.md](docs/DESIGN.md) (`Plus Jakarta Sans` + `JetBrains Mono` với `tabular-nums`, bảng 9 màu AuctionHub)
- **Icons & Media**: `lucide-react-native` (`strokeWidth={1.5}`), `expo-image` (`AppImage` có fallback tự động)
- **Toast & In-App Banner**: `react-native-toast-message` cấu hình hairline qua `AppToast` / `showToast()`
- **Server State & Cache**: TanStack React Query v5 (`@tanstack/react-query`) gắn `focusManager` (`AppState`) & `onlineManager` (`NetInfo`)
- **Client State**: Redux Toolkit (`@reduxjs/toolkit`, `react-redux`) cho `auth` và `ui` (`isOffline`, socket status, `unreadNotificationCount`)
- **HTTP Client**: Axios với interceptor **single-flight refresh token mutex** và chuẩn hóa Error envelope (`AppApiError`)
- **Realtime**: Socket.IO client (`socket.io-client`), quản lý 2 singleton socket (`auctionSocket` hỗ trợ guest read-only, `notifSocket` chỉ kết nối khi có `accessToken`), tự động reconnect theo `AppState` & `NetInfo`
- **Security Storage**: `expo-secure-store` (Keychain trên iOS / EncryptedSharedPreferences trên Android)
- **Form & Validation**: React Hook Form + `@hookform/resolvers` + Zod v4
- **Contract Synchronization**: `openapi-typescript` sinh types từ OpenAPI 3.1 sang `src/contracts/api.generated.ts`
- **Deep Linking**: Scheme `auctionapp://` hỗ trợ các route `orders/:orderId`, `auctions/:auctionId`, `products/:productId`, `payment-return`

---

## 2. Cấu trúc thư mục (Feature-based)

```text
├── contracts/                      # Backend contracts (OpenAPI 3.1 & socket.json)
├── docs/
│   ├── DESIGN.md                   # Quy chuẩn giao diện AuctionHub (bắt buộc tuân thủ)
│   ├── design/                     # Mockup HTML & ảnh tham khảo từng màn hình Mobile
│   ├── FE-QUICKSTART.md            # Hướng dẫn chạy Backend Docker local cho team FE
│   └── online-auction-frontend-plan.md  # Kế hoạch phân việc & tiêu chí nghiệm thu FD0–FD8
├── scripts/
│   └── sync-contracts.mjs          # Script gộp OpenAPI JSON và sinh TypeScript types
├── src/
│   ├── api/
│   │   └── client.ts               # Axios client, single-flight refresh token mutex, error envelope
│   ├── components/                 # Shared Defensive UI (ErrorBoundary, EmptyState, ErrorState, StatusBadge, Skeleton, AppImage, AppToast, OfflineBanner)
│   ├── contracts/
│   │   ├── api.generated.ts        # Types tự động sinh từ OpenAPI contracts
│   │   ├── openapi/                # Bản sao các file JSON OpenAPI từ BE
│   │   └── socket.json             # Bản sao socket event contract
│   ├── features/                   # Chia theo 6 domain nghiệp vụ (mỗi domain gồm components/, hooks/, mocks/, screens/)
│   │   ├── auth/
│   │   ├── products/
│   │   ├── auctions/
│   │   ├── orders/
│   │   ├── payments/
│   │   └── notifications/
│   ├── lib/
│   │   ├── socket.ts               # auctionSocket, notifSocket, AppState + NetInfo auto reconnect
│   │   ├── queryClient.ts          # TanStack Query client + focusManager/onlineManager RN
│   │   ├── money.ts                # BigInt VND arithmetic & formatter
│   │   ├── time.ts                 # UTC ISO <-> Local GMT+7 & auction countdown
│   │   └── idempotency.ts          # UUID v4 generator cho header Idempotency-Key
│   ├── navigation/
│   │   ├── types.ts                # Type definitions cho navigation params
│   │   ├── linking.ts              # Deep link configuration (auctionapp://)
│   │   ├── RootNavigator.tsx       # Root Native Stack Navigator
│   │   ├── MainTabNavigator.tsx    # 5 Tabs: Khám phá, Đấu giá, Đơn hàng, Thông báo, Hồ sơ
│   │   └── AuthNavigator.tsx       # Auth Stack (Login, Register)
│   ├── storage/
│   │   └── tokenStorage.ts         # expo-secure-store lưu accessToken & refreshToken
│   ├── store/                      # Redux Toolkit store (authSlice, uiSlice)
│   └── theme/                      # 9 màu AuctionHub, typography (Plus Jakarta Sans & JetBrains Mono), spacing/radius tokens
├── App.tsx                         # Entry point tích hợp Fonts, ErrorBoundary, Providers, AppToast
└── app.json                        # Cấu hình Expo, scheme "auctionapp", usesCleartextTraffic
```

---

## 3. Khởi chạy Backend Local & Cấu hình Mạng (`.env`)

### Bước 1: Dựng Backend MVP bằng Docker
Xem hướng dẫn chi tiết 5 lệnh khởi động Backend, tài khoản seed (`admin@auction.test`, `seller@auction.test`, `bidder@auction.test`, `bidder2@auction.test`) và 6 lưu ý tích hợp tại [docs/FE-QUICKSTART.md](docs/FE-QUICKSTART.md).

### Bước 2: Tạo file `.env` cho Mobile
```bash
cp .env.example .env
```

### Hướng dẫn cấu hình IP kết nối Backend theo môi trường:

| Môi trường chạy | `EXPO_PUBLIC_API_BASE_URL` | `EXPO_PUBLIC_SOCKET_AUCTION_URL` | `EXPO_PUBLIC_SOCKET_NOTIF_URL` | Ghi chú |
| --- | --- | --- | --- | --- |
| **Android Emulator** | `http://10.0.2.2:8080` | `http://10.0.2.2:3003/auctions` | `http://10.0.2.2:3006/notifications` | Android Emulator dùng `10.0.2.2` để trỏ về localhost máy host |
| **iOS Simulator** | `http://localhost:8080` | `http://localhost:3003/auctions` | `http://localhost:3006/notifications` | iOS Simulator chia sẻ mạng trực tiếp với máy macOS host |
| **Thiết bị thật (Expo Go / LAN)** | `http://<IP_LAN>:8080` | `http://<IP_LAN>:3003/auctions` | `http://<IP_LAN>:3006/notifications` | Tìm IP LAN qua lệnh `ip a` hoặc `ifconfig` (ví dụ: `192.168.1.50`) |

> [!NOTE]
> Android dev đã được bật cấu hình `usesCleartextTraffic: true` trong `app.json` để cho phép kết nối HTTP không qua HTTPS trong môi trường phát triển local.

---

## 4. Các lệnh phát triển (Commands)

```bash
# 1. Cài đặt dependencies
npm install

# 2. Đồng bộ types từ Backend OpenAPI contracts
npm run contracts:sync

# 3. Khởi chạy Expo Dev Server
npx expo start

# 4. Kiểm tra TypeScript types
npm run typecheck

# 5. Kiểm tra linter
npm run lint
```

---

## 5. Tài liệu Thiết kế & Quy chuẩn Bàn giao

- **Design System bắt buộc:** [docs/DESIGN.md](docs/DESIGN.md) — sử dụng 9 token màu trong `src/theme/colors.ts`, font `Plus Jakarta Sans` + `JetBrains Mono`, icon Lucide, Light Mode Only, không dùng màu `#2563EB` hay Emoji làm UI icon.
- **Mockup giao diện Mobile:** Thư mục `docs/design/` (`code.html` + `screen.png` cho từng màn hình).
- **Kế hoạch phân task cho TV3:** [docs/online-auction-frontend-plan.md](docs/online-auction-frontend-plan.md) (`MOB-AUTH-01`, `MOB-PROD-01`, `MOB-AUC-01`, `MOB-ORD-01`, `MOB-NOTIF-01`, `FE-INT-01`).

---

## 6. Kiểm thử Deep Linking

Ứng dụng hỗ trợ scheme `auctionapp://`. Có thể kiểm tra bằng lệnh terminal:

```bash
# Mở phòng đấu giá
npx uri-scheme open "auctionapp://auctions/auc-uuid-123" --android

# Mở chi tiết đơn hàng
npx uri-scheme open "auctionapp://orders/ord-uuid-456" --android

# Callback thanh toán VNPay
npx uri-scheme open "auctionapp://payment-return?orderId=ord-uuid-456&status=SUCCESS" --android
```
