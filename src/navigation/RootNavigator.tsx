import React, { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus, StyleSheet, TouchableOpacity } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react-native';
import type { RootStackParamList } from './types';
import { resetToAuthLogin } from './navigationRef';
import MainTabNavigator from './MainTabNavigator';
import AuthNavigator from './AuthNavigator';
import SplashScreen from '../features/auth/screens/SplashScreen';
import { useAuthBootstrap } from '../features/auth/hooks/useAuth';
import ProductDetailScreen from '../features/products/screens/ProductDetailScreen';
import AuctionRoomScreen from '../features/auctions/screens/AuctionRoomScreen';
import OrderDetailScreen from '../features/orders/screens/OrderDetailScreen';
import PaymentReturnScreen from '../features/payments/screens/PaymentReturnScreen';
import VnpayWebViewScreen from '../features/payments/screens/VnpayWebViewScreen';
import SellerOverviewScreen from '../features/seller/screens/SellerOverviewScreen';
import PaymentMethodsScreen from '../features/payments/screens/PaymentMethodsScreen';
import DepositHistoryScreen from '../features/payments/screens/DepositHistoryScreen';
import SellerApplicationScreen from '../features/auth/screens/SellerApplicationScreen';
import { useNotificationSocket } from '../features/notifications/hooks/useNotificationSocket';
import { syncSessionRoleIfChanged } from '../features/auth/hooks/useSellerApplication';
import { onForbidden, onUnauthorized } from '../api/client';
import { showToast } from '../components';
import { useAppDispatch, useAppSelector } from '../store';
import { colors, fontFamily, layout } from '../theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function NotificationSocketBridge() {
  useNotificationSocket();
  return null;
}

export default function RootNavigator() {
  useAuthBootstrap();

  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const { isLoading, isAuthenticated } = useAppSelector((state) => state.auth);
  const wasAuthenticatedRef = useRef(isAuthenticated);

  useEffect(() => {
    wasAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    return onUnauthorized(() => {
      if (wasAuthenticatedRef.current) {
        showToast({
          type: 'error',
          title: 'Phiên đăng nhập hết hạn',
          message: 'Vui lòng đăng nhập lại để tiếp tục.',
        });
        resetToAuthLogin();
      }
    });
  }, []);

  // Keep user role synced instantly when Admin upgrades/downgrades role (app foreground or 403)
  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }

    const unsubscribeForbidden = onForbidden(() => {
      if (wasAuthenticatedRef.current) {
        void syncSessionRoleIfChanged(queryClient, dispatch, { force: true });
      }
    });

    let currentAppState: string = AppState.currentState || 'active';
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const returningToForeground =
        (currentAppState === 'background' || currentAppState === 'inactive') &&
        nextState === 'active';
      currentAppState = nextState;

      if (returningToForeground && wasAuthenticatedRef.current) {
        void syncSessionRoleIfChanged(queryClient, dispatch);
      }
    });

    return () => {
      unsubscribeForbidden();
      appStateSub.remove();
    };
  }, [dispatch, isAuthenticated, queryClient]);

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <>
      <NotificationSocketBridge />
      <Stack.Navigator
        initialRouteName={isAuthenticated ? 'MainTabs' : 'Auth'}
        screenOptions={({ navigation }) => ({
          headerTitleAlign: 'left',
          headerShadowVisible: false,
          headerStyle: {
            backgroundColor: colors.surface,
          },
          headerTitleStyle: {
            fontFamily: fontFamily.sansBold,
            fontSize: 18,
            color: colors.ink,
          },
          headerTintColor: colors.ink,
          headerBackVisible: false,
          headerLeft: ({ canGoBack }) =>
            canGoBack ? (
              <TouchableOpacity
                accessibilityLabel="Quay lại"
                onPress={() => navigation.goBack()}
                style={styles.backButton}
                activeOpacity={0.75}
              >
                <ArrowLeft size={20} color={colors.ink} strokeWidth={1.5} />
              </TouchableOpacity>
            ) : null,
        })}
      >
        <Stack.Screen
          name="MainTabs"
          component={MainTabNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Auth"
          component={AuthNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ProductDetail"
          component={ProductDetailScreen}
          options={{ title: 'Chi tiết sản phẩm' }}
        />
        <Stack.Screen
          name="AuctionRoom"
          component={AuctionRoomScreen}
          options={{ title: 'Phòng đấu giá' }}
        />
        <Stack.Screen
          name="OrderDetail"
          component={OrderDetailScreen}
          options={{ title: 'Chi tiết đơn hàng' }}
        />
        <Stack.Screen
          name="VnpayWebView"
          component={VnpayWebViewScreen}
          options={{ title: 'Thanh toán VNPay' }}
        />
        <Stack.Screen
          name="PaymentReturn"
          component={PaymentReturnScreen}
          options={{ title: 'Kết quả thanh toán' }}
        />
        <Stack.Screen
          name="SellerOverview"
          component={SellerOverviewScreen}
          options={{ title: 'Kênh người bán' }}
        />
        <Stack.Screen
          name="PaymentMethods"
          component={PaymentMethodsScreen}
          options={{ title: 'Phương thức thanh toán' }}
        />
        <Stack.Screen
          name="DepositHistory"
          component={DepositHistoryScreen}
          options={{ title: 'Lịch sử đặt cọc' }}
        />
        <Stack.Screen
          name="SellerApplication"
          component={SellerApplicationScreen}
          options={{ title: 'Đăng ký người bán' }}
        />
      </Stack.Navigator>
    </>
  );
}

const styles = StyleSheet.create({
  backButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
    marginRight: 4,
  },
});
