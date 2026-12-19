import { getExpoGoProjectConfig, isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { NativeModules } from 'react-native';
import { AppApiError, normalizeApiError } from '../../../api/client';

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const DEFAULT_GOOGLE_WEB_CALLBACK_URL = 'http://localhost:5173/auth/google/callback';

export interface MobileRelayState {
  p: 'mobile';
  n: string;
  r: string;
}

export interface OAuthCallbackParams {
  code?: string;
  state?: string;
  error?: string;
  errorDescription?: string;
}

function utf8ToBytes(input: string): number[] {
  const encoded = encodeURIComponent(input);
  const bytes: number[] = [];
  for (let i = 0; i < encoded.length; i += 1) {
    if (encoded[i] === '%' && i + 2 < encoded.length) {
      const hex = encoded.slice(i + 1, i + 3);
      const parsed = Number.parseInt(hex, 16);
      if (!Number.isNaN(parsed)) {
        bytes.push(parsed);
        i += 2;
        continue;
      }
    }
    bytes.push(encoded.charCodeAt(i));
  }
  return bytes;
}

function bytesToUtf8(bytes: number[]): string | null {
  try {
    let percentEncoded = '';
    for (const byte of bytes) {
      percentEncoded += `%${byte.toString(16).padStart(2, '0')}`;
    }
    return decodeURIComponent(percentEncoded);
  } catch {
    return null;
  }
}

/**
 * Encodes a UTF-8 string into unpadded RFC 4648 base64url (Hermes-safe).
 */
export function encodeBase64Url(input: string): string {
  const bytes = utf8ToBytes(input);
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    output += BASE64URL_ALPHABET[(b0 >> 2) & 0x3f];
    output += BASE64URL_ALPHABET[((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0f)];
    if (hasB1) {
      output += BASE64URL_ALPHABET[((b1 & 0x0f) << 2) | ((b2 >> 6) & 0x03)];
    }
    if (hasB2) {
      output += BASE64URL_ALPHABET[b2 & 0x3f];
    }
  }
  return output;
}

/**
 * Decodes an RFC 4648 base64url string back to UTF-8 (Hermes-safe).
 */
export function decodeBase64Url(input: string): string | null {
  if (!input || typeof input !== 'string') return null;
  const cleaned = input.trim().replace(/=+$/, '');
  if (!cleaned || !/^[A-Za-z0-9\-_]+$/.test(cleaned) || cleaned.length % 4 === 1) {
    return null;
  }

  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = BASE64URL_ALPHABET.indexOf(cleaned[i]);
    const c1 = BASE64URL_ALPHABET.indexOf(cleaned[i + 1]);
    const c2 = i + 2 < cleaned.length ? BASE64URL_ALPHABET.indexOf(cleaned[i + 2]) : -1;
    const c3 = i + 3 < cleaned.length ? BASE64URL_ALPHABET.indexOf(cleaned[i + 3]) : -1;

    if (c0 < 0 || c1 < 0) return null;
    bytes.push(((c0 << 2) | (c1 >> 4)) & 0xff);
    if (c2 >= 0) {
      bytes.push((((c1 & 0x0f) << 4) | (c2 >> 2)) & 0xff);
      if (c3 >= 0) {
        bytes.push((((c2 & 0x03) << 6) | c3) & 0xff);
      }
    }
  }
  return bytesToUtf8(bytes);
}

/**
 * Encodes `{ p: 'mobile', n: nonce, r: mobileReturnUrl }` as base64url for Web callback relay.
 */
export function encodeMobileRelayState(nonce: string, mobileReturnUrl: string): string {
  const payload: MobileRelayState = {
    p: 'mobile',
    n: nonce,
    r: mobileReturnUrl,
  };
  return encodeBase64Url(JSON.stringify(payload));
}

/**
 * Decodes a mobile relay state string and validates its shape.
 */
export function decodeMobileRelayState(
  rawState: string | null | undefined
): MobileRelayState | null {
  if (!rawState || typeof rawState !== 'string') return null;
  const decoded = decodeBase64Url(rawState);
  if (!decoded) return null;

  try {
    const parsed = JSON.parse(decoded) as Partial<MobileRelayState> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.p !== 'mobile' ||
      typeof parsed.n !== 'string' ||
      !parsed.n.trim() ||
      typeof parsed.r !== 'string' ||
      !parsed.r.trim()
    ) {
      return null;
    }
    return {
      p: 'mobile',
      n: parsed.n,
      r: parsed.r,
    };
  } catch {
    return null;
  }
}

export function getGoogleWebCallbackUrl(): string {
  const configured = process.env.EXPO_PUBLIC_GOOGLE_WEB_CALLBACK_URL?.trim();
  return configured || DEFAULT_GOOGLE_WEB_CALLBACK_URL;
}

function normalizeExpoBaseToReturnUrl(baseUrl: string, normalizedPath: string): string | null {
  const trimmed = baseUrl.trim();
  if (!/^exps?:\/\//i.test(trimmed)) return null;
  const withoutQueryOrHash = trimmed.split(/[?#]/)[0];
  const base = withoutQueryOrHash.replace(/\/--(?:\/.*)?$/, '').replace(/\/+$/, '');
  if (!/^exps?:\/\/[^/]+/i.test(base)) return null;
  return `${base}/--/${normalizedPath}`;
}

export function getMobileOAuthDebugInfo() {
  const constantsRecord = Constants as unknown as {
    linkingUri?: unknown;
    experienceUrl?: unknown;
    executionEnvironment?: unknown;
    expoConfig?: { hostUri?: unknown } | null;
    expoGoConfig?: { debuggerHost?: unknown } | null;
  };
  return {
    isExpoGo: isRunningInExpoGo(),
    executionEnvironment: constantsRecord.executionEnvironment,
    linkingUri: constantsRecord.linkingUri,
    experienceUrl: constantsRecord.experienceUrl,
    hostUri: constantsRecord.expoConfig?.hostUri,
    debuggerHost:
      constantsRecord.expoGoConfig?.debuggerHost ?? getExpoGoProjectConfig()?.debuggerHost,
    scriptURL: (NativeModules as { SourceCode?: { scriptURL?: string } })?.SourceCode?.scriptURL,
  };
}

/**
 * Resolves the deep-link callback URL for Google OAuth.
 * Ensures Expo Go always uses the active experience `exp://` / `exps://` host (e.g. 127.0.0.1:8081)
 * even if `Linking.createURL()` falls back to the standalone `auctionapp://` scheme.
 */
export function resolveMobileOAuthReturnUrl(path = 'auth/google/callback'): string {
  const configured = process.env.EXPO_PUBLIC_MOBILE_OAUTH_RETURN_URL?.trim();
  if (configured && /^(exp|exps|auctionapp):\/\//i.test(configured)) {
    return configured;
  }

  const normalizedPath = path.replace(/^\/+/, '');
  const defaultUrl = Linking.createURL(normalizedPath);

  if (/^exps?:\/\//i.test(defaultUrl)) {
    return defaultUrl;
  }

  if (isRunningInExpoGo()) {
    const constantsRecord = Constants as unknown as {
      linkingUri?: unknown;
      experienceUrl?: unknown;
      expoConfig?: { hostUri?: unknown } | null;
      expoGoConfig?: { debuggerHost?: unknown } | null;
    };

    if (typeof constantsRecord.linkingUri === 'string') {
      const fromLinkingUri = normalizeExpoBaseToReturnUrl(
        constantsRecord.linkingUri,
        normalizedPath
      );
      if (fromLinkingUri) return fromLinkingUri;
    }

    if (typeof constantsRecord.experienceUrl === 'string') {
      const fromExperienceUrl = normalizeExpoBaseToReturnUrl(
        constantsRecord.experienceUrl,
        normalizedPath
      );
      if (fromExperienceUrl) return fromExperienceUrl;
    }

    let scheme: 'exp' | 'exps' = 'exp';
    const scriptUrl = (NativeModules as { SourceCode?: { scriptURL?: string } })?.SourceCode
      ?.scriptURL;
    let scriptHost = '';
    if (typeof scriptUrl === 'string' && /^https?:\/\//i.test(scriptUrl)) {
      try {
        const parsed = new URL(scriptUrl);
        if (parsed.protocol === 'https:') {
          scheme = 'exps';
        }
        if (parsed.host) {
          scriptHost = /^localhost(?::|$)/i.test(parsed.host)
            ? parsed.host.replace(/^localhost/i, '127.0.0.1')
            : parsed.host;
        }
      } catch {
        // Ignore malformed scriptURL
      }
    }

    const hostUri =
      typeof constantsRecord.expoConfig?.hostUri === 'string'
        ? constantsRecord.expoConfig.hostUri.trim()
        : '';
    const goDebuggerHost =
      typeof constantsRecord.expoGoConfig?.debuggerHost === 'string'
        ? constantsRecord.expoGoConfig.debuggerHost.trim()
        : '';
    const legacyDebuggerHost = getExpoGoProjectConfig()?.debuggerHost?.trim() || '';

    const host = hostUri || goDebuggerHost || legacyDebuggerHost || scriptHost || '127.0.0.1:8081';
    const cleanHost = host.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `${scheme}://${cleanHost}/--/${normalizedPath}`;
  }

  return defaultUrl;
}

function safeDecodeQueryComponent(raw: string): string {
  const plusAsSpace = raw.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(plusAsSpace);
  } catch {
    return plusAsSpace;
  }
}

/**
 * Parses `code`, `state`, `error`, and `error_description` from the Expo redirect callback URL.
 */
export function extractOAuthCallbackParams(url: string): OAuthCallbackParams {
  if (!url || typeof url !== 'string') return {};
  const hashIdx = url.indexOf('#');
  const withoutHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const queryIdx = withoutHash.indexOf('?');
  if (queryIdx < 0) return {};

  const queryString = withoutHash.slice(queryIdx + 1);
  if (!queryString) return {};

  const params: OAuthCallbackParams = {};
  for (const pair of queryString.split('&')) {
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    const key = safeDecodeQueryComponent(eqIdx < 0 ? pair : pair.slice(0, eqIdx)).trim();
    const value = eqIdx < 0 ? '' : safeDecodeQueryComponent(pair.slice(eqIdx + 1));

    if (key === 'code') params.code = value;
    else if (key === 'state') params.state = value;
    else if (key === 'error') params.error = value;
    else if (key === 'error_description') params.errorDescription = value;
  }

  return params;
}

function toAppApiError(err: unknown): AppApiError {
  if (err instanceof AppApiError) {
    return err;
  }
  if (err instanceof Error) {
    return normalizeApiError(err);
  }
  return new AppApiError('Đã xảy ra lỗi không xác định');
}

/**
 * Detects whether an auth error indicates an inactive or disabled user account.
 */
export function isInactiveAccountError(err: unknown): boolean {
  const apiErr = toAppApiError(err);
  const code = (apiErr.code || '').toUpperCase();
  const msgLower = (apiErr.message || '').toLowerCase();

  return (
    code === 'ACCOUNT_DISABLED' ||
    code === 'ACCOUNT_LOCKED' ||
    code === 'USER_INACTIVE' ||
    msgLower.includes('inactive') ||
    msgLower.includes('bị khóa')
  );
}

/**
 * Maps local login, registration, and Google OAuth errors into natural Vietnamese UX copy.
 */
export function mapAuthErrorMessage(
  err: unknown,
  context: 'login' | 'register' | 'google'
): string {
  const apiErr = toAppApiError(err);
  const status = apiErr.status;
  const code = (apiErr.code || '').toUpperCase();
  const rawMessage = apiErr.message || '';
  const msgLower = rawMessage.toLowerCase();

  if (status === 501 || code === 'FEATURE_NOT_IMPLEMENTED') {
    return context === 'google'
      ? 'Đăng nhập Google hiện chưa được bật trên máy chủ.'
      : 'Tính năng này chưa được cấu hình trên máy chủ.';
  }

  if (status === 502 && context === 'google') {
    return 'Không thể kết nối máy chủ Google lúc này, vui lòng thử lại sau.';
  }

  if (isInactiveAccountError(apiErr)) {
    return 'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động. Vui lòng liên hệ quản trị viên.';
  }

  if (context === 'login') {
    if (status === 401 || code === 'UNAUTHORIZED') {
      if (
        msgLower.includes('google sign-in') ||
        msgLower.includes('continue with google')
      ) {
        return 'Tài khoản này sử dụng Google Sign-In. Vui lòng bấm "Tiếp tục với Google".';
      }
      return 'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.';
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.';
    }

    return rawMessage || 'Đăng nhập thất bại. Vui lòng thử lại.';
  }

  if (context === 'register') {
    if (status === 409 || code === 'CONFLICT') {
      if (
        msgLower.includes('already exists with google') ||
        msgLower.includes('sign in with google')
      ) {
        return 'Email này đã đăng ký bằng Google. Vui lòng chuyển sang đăng nhập với Google.';
      }
      return 'Địa chỉ email này đã được sử dụng trên hệ thống. Vui lòng đăng nhập hoặc sử dụng email khác.';
    }

    if (status === 400 || code === 'INVALID_REQUEST') {
      return rawMessage || 'Thông tin đăng ký không hợp lệ. Vui lòng kiểm tra lại.';
    }

    return rawMessage || 'Không thể đăng ký tài khoản. Vui lòng thử lại.';
  }

  // context === 'google'
  if (status === 409 || code === 'CONFLICT') {
    if (
      msgLower.includes('another google account') ||
      msgLower.includes('already linked')
    ) {
      return 'Email này đã được liên kết với một tài khoản Google khác.';
    }
    return rawMessage || 'Email này đang xung đột với tài khoản Google khác.';
  }

  if (status === 401 || code === 'UNAUTHORIZED') {
    if (msgLower.includes('not verified')) {
      return 'Email tài khoản Google của bạn chưa được xác minh. Vui lòng xác minh với Google và thử lại.';
    }
    if (
      msgLower.includes('authorization code') ||
      msgLower.includes('expired') ||
      msgLower.includes('invalid')
    ) {
      return 'Mã xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử đăng nhập lại.';
    }
    return rawMessage || 'Xác thực Google không thành công. Vui lòng thử lại.';
  }

  if (status === 403 || code === 'FORBIDDEN') {
    return 'Tài khoản của bạn đã bị khóa hoặc không có quyền truy cập.';
  }

  return rawMessage || 'Đăng nhập với Google không thành công. Vui lòng thử lại.';
}
