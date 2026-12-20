import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { getGoogleAuthUrl, loginWithGoogle } from '../../../api/auth.api';
import { AppApiError } from '../../../api/client';
import { showToast } from '../../../components';
import { resetToMainTabs } from '../../../navigation/navigationRef';
import { useAppDispatch } from '../../../store';
import { clearLocalAuthSession, completeSessionFromTokens } from './useAuth';
import {
  decodeMobileRelayState,
  encodeMobileRelayState,
  extractOAuthCallbackParams,
  getGoogleWebCallbackUrl,
  getMobileOAuthDebugInfo,
  isInactiveAccountError,
  mapAuthErrorMessage,
  resolveMobileOAuthReturnUrl,
} from '../utils/googleAuthHelper';

WebBrowser.maybeCompleteAuthSession();

export interface UseGoogleAuthOptions {
  onError?: (message: string) => void;
}

export function useGoogleAuth(options?: UseGoogleAuthOptions) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const inFlightRef = useRef(false);
  const onErrorRef = useRef(options?.onError);

  useEffect(() => {
    onErrorRef.current = options?.onError;
  }, [options?.onError]);

  const signInWithGoogle = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);

    try {
      const nonce = Crypto.randomUUID();
      const mobileReturnUrl = resolveMobileOAuthReturnUrl('auth/google/callback');
      if (__DEV__) {
        console.log('[GoogleAuth] mobileReturnUrl:', mobileReturnUrl, getMobileOAuthDebugInfo());
      }
      const state = encodeMobileRelayState(nonce, mobileReturnUrl);
      const webCallbackUrl = getGoogleWebCallbackUrl();

      const { url } = await getGoogleAuthUrl({
        redirectUri: webCallbackUrl,
        state,
      });

      if (!url || !/^https?:\/\//i.test(url)) {
        throw new AppApiError(
          'Không nhận được liên kết xác thực Google hợp lệ.',
          'INVALID_GOOGLE_URL'
        );
      }

      const result = await WebBrowser.openAuthSessionAsync(url, mobileReturnUrl);
      if (__DEV__) {
        console.log('[GoogleAuth] browser result:', {
          type: result.type,
          hasUrl: 'url' in result && Boolean(result.url),
        });
      }

      if (result.type !== 'success' || !result.url) {
        return;
      }

      const callbackParams = extractOAuthCallbackParams(result.url);

      if (callbackParams.error) {
        if (callbackParams.error === 'access_denied') {
          showToast({
            type: 'info',
            title: 'Đã hủy đăng nhập Google',
            message: 'Bạn đã hủy xác thực với tài khoản Google.',
          });
          return;
        }
        throw new AppApiError(
          callbackParams.errorDescription || 'Xác thực Google không thành công.',
          'GOOGLE_OAUTH_FAILED',
          401
        );
      }

      const decodedState = decodeMobileRelayState(callbackParams.state);
      if (!decodedState || decodedState.n !== nonce) {
        throw new AppApiError(
          'Phiên xác thực Google không khớp hoặc đã hết hạn. Vui lòng thử lại.',
          'INVALID_OAUTH_STATE',
          401
        );
      }

      if (!callbackParams.code) {
        throw new AppApiError(
          'Không nhận được mã xác thực từ Google. Vui lòng thử lại.',
          'MISSING_GOOGLE_CODE',
          401
        );
      }

      const tokens = await loginWithGoogle({
        code: callbackParams.code,
        redirectUri: webCallbackUrl,
      });

      const user = await completeSessionFromTokens(tokens, queryClient, dispatch);

      showToast({
        type: 'success',
        title: 'Đăng nhập thành công',
        message: `Chào mừng ${user?.name ?? 'bạn'} quay trở lại AuctionHub.`,
      });
      resetToMainTabs();
    } catch (err) {
      if (isInactiveAccountError(err)) {
        await clearLocalAuthSession(queryClient);
      }

      const friendlyMessage = mapAuthErrorMessage(err, 'google');
      onErrorRef.current?.(friendlyMessage);
      showToast({
        type: 'error',
        title: 'Đăng nhập Google thất bại',
        message: friendlyMessage,
      });
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  }, [dispatch, queryClient]);

  return {
    signInWithGoogle,
    isLoading,
  };
}
