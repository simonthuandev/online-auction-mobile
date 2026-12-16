import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { CreditCard, X } from 'lucide-react-native';
import { WebView, type WebViewNavigation, type WebViewProps } from 'react-native-webview';
import { EmptyState, ErrorBoundary, ErrorState } from '../../../components';
import type { AppNavigationProp, RootStackParamList } from '../../../navigation/types';
import { colors, fontFamily, layout, spacing } from '../../../theme';
import {
  extractOrderIdFromVnpayParams,
  extractQueryParamsFromUrl,
  extractVnpayParams,
  isSafeHttpUrl,
  isVnpayReturnUrl,
} from '../utils/vnpayHelper';

type ShouldStartLoadRequest = Parameters<
  NonNullable<WebViewProps['onShouldStartLoadWithRequest']>
>[0];
type WebViewProgressEvent = Parameters<NonNullable<WebViewProps['onLoadProgress']>>[0];
type WebViewErrorEvent = Parameters<NonNullable<WebViewProps['onError']>>[0];

function VnpayWebViewScreenContent() {
  const route = useRoute<RouteProp<RootStackParamList, 'VnpayWebView'>>();
  const navigation = useNavigation<AppNavigationProp>();

  const paymentUrl = route.params?.paymentUrl?.trim() ?? '';
  const orderId = route.params?.orderId?.trim() ?? '';
  const isValidParams = isSafeHttpUrl(paymentUrl) && Boolean(orderId);

  const webViewRef = useRef<WebView<object>>(null);
  const handledRef = useRef(false);

  const [loadProgress, setLoadProgress] = useState(0);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const confirmClose = useCallback(() => {
    Alert.alert(
      'Đóng cổng thanh toán VNPay?',
      'Bạn có thể quay lại đơn hàng và bấm "Tiếp tục thanh toán VNPay" bất cứ lúc nào khi yêu cầu còn hiệu lực.',
      [
        { text: 'Tiếp tục thanh toán', style: 'cancel' },
        {
          text: 'Đóng',
          style: 'destructive',
          onPress: () => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else if (orderId) {
              navigation.replace('OrderDetail', { orderId });
            } else {
              navigation.navigate('MainTabs', { screen: 'Orders' });
            }
          },
        },
      ]
    );
  }, [navigation, orderId]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          accessibilityLabel="Đóng thanh toán VNPay"
          onPress={confirmClose}
          style={styles.closeButton}
          activeOpacity={0.75}
        >
          <X size={18} color={colors.ink} strokeWidth={1.5} />
          <Text style={styles.closeButtonText}>Đóng</Text>
        </TouchableOpacity>
      ),
    });
  }, [confirmClose, navigation]);

  const interceptReturnUrl = useCallback(
    (url: string | undefined): boolean => {
      if (!url || !isVnpayReturnUrl(url)) {
        return false;
      }

      if (handledRef.current) {
        return true;
      }
      handledRef.current = true;

      const allParams = extractQueryParamsFromUrl(url);
      const vnpQuery = extractVnpayParams(allParams);
      const resolvedOrderId =
        orderId || extractOrderIdFromVnpayParams(allParams);

      navigation.replace('PaymentReturn', {
        orderId: resolvedOrderId,
        status: allParams.status,
        vnp_ResponseCode: vnpQuery.vnp_ResponseCode ?? allParams.vnp_ResponseCode,
        vnpQuery: Object.keys(vnpQuery).length > 0 ? vnpQuery : undefined,
      });

      return true;
    },
    [navigation, orderId]
  );

  const handleShouldStartLoad = useCallback(
    (request: ShouldStartLoadRequest): boolean => !interceptReturnUrl(request.url),
    [interceptReturnUrl]
  );

  const handleNavigationStateChange = useCallback(
    (navState: WebViewNavigation) => {
      if (navState?.url) {
        interceptReturnUrl(navState.url);
      }
    },
    [interceptReturnUrl]
  );

  const handleLoadProgress = useCallback((event: WebViewProgressEvent) => {
    setLoadProgress(event.nativeEvent.progress ?? 0);
  }, []);

  const handleLoadEnd = useCallback(() => {
    setIsInitialLoading(false);
  }, []);

  const handleError = useCallback((event: WebViewErrorEvent) => {
    if (handledRef.current || isVnpayReturnUrl(event.nativeEvent.url)) {
      return;
    }
    setIsInitialLoading(false);
    setLoadError(
      event.nativeEvent.description ||
        'Không thể tải trang thanh toán VNPay. Vui lòng kiểm tra kết nối mạng.'
    );
  }, []);

  const handleReload = useCallback(() => {
    setLoadError(null);
    setIsInitialLoading(true);
    setLoadProgress(0);
    webViewRef.current?.reload();
  }, []);

  if (!isValidParams) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<CreditCard size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Liên kết thanh toán không hợp lệ"
          description="Không thể mở cổng thanh toán VNPay cho đơn hàng này. Vui lòng thử tạo lại yêu cầu thanh toán."
          actionLabel="Quay lại"
          onAction={() => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('MainTabs', { screen: 'Orders' });
            }
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {loadProgress > 0 && loadProgress < 1 && !loadError ? (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(100, Math.round(loadProgress * 100))}%` },
            ]}
          />
        </View>
      ) : null}

      {loadError ? (
        <View style={styles.centerContainer}>
          <ErrorState
            title="Không thể tải cổng thanh toán VNPay"
            message={loadError}
            onRetry={handleReload}
          />
        </View>
      ) : (
        <View style={styles.webViewWrap}>
          <WebView<object>
            ref={webViewRef}
            source={{ uri: paymentUrl }}
            originWhitelist={['http://*', 'https://*', 'auctionapp://*']}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            onShouldStartLoadWithRequest={handleShouldStartLoad}
            onNavigationStateChange={handleNavigationStateChange}
            onLoadProgress={handleLoadProgress}
            onLoadEnd={handleLoadEnd}
            onError={handleError}
            style={styles.webView}
          />

          {isInitialLoading ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color={colors.vermilion} />
              <Text style={styles.loadingText}>Đang kết nối cổng thanh toán VNPay...</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

export default function VnpayWebViewScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị cổng thanh toán VNPay">
      <VnpayWebViewScreenContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
  },
  closeButton: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs,
  },
  closeButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  progressTrack: {
    height: 3,
    width: '100%',
    backgroundColor: colors.hairline,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.vermilion,
  },
  webViewWrap: {
    flex: 1,
    position: 'relative',
  },
  webView: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  loadingText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
});
