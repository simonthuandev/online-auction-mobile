import { apiClient } from './client';
import type { components, operations } from '../contracts/api.generated';

export type AuthUser = components['schemas']['User'];
export type AuthTokens = components['schemas']['Tokens'];
export type PublicUserProfile = components['schemas']['PublicUserProfile'];

export type LoginPayload = NonNullable<
  operations['auth_post__api_auth_login']['requestBody']
>['content']['application/json'];

export type RegisterPayload = NonNullable<
  operations['auth_post__api_auth_register']['requestBody']
>['content']['application/json'];

export type UpdateProfilePayload = NonNullable<
  operations['auth_patch__api_auth_me']['requestBody']
>['content']['application/json'];

export type GoogleAuthUrlParams =
  operations['auth_get__api_auth_google_url']['parameters']['query'];

export type GoogleAuthUrlResponse =
  operations['auth_get__api_auth_google_url']['responses'][200]['content']['application/json'];

export type GoogleLoginPayload = NonNullable<
  operations['auth_post__api_auth_google']['requestBody']
>['content']['application/json'];

export type LogoutResponse =
  operations['auth_post__api_auth_logout']['responses'][200]['content']['application/json'];

export async function login(payload: LoginPayload): Promise<AuthTokens> {
  const response = await apiClient.post<AuthTokens>('/api/auth/login', payload);
  return response.data;
}

export async function register(payload: RegisterPayload): Promise<AuthUser> {
  const response = await apiClient.post<AuthUser>('/api/auth/register', payload);
  return response.data;
}

export async function getMe(): Promise<AuthUser> {
  const response = await apiClient.get<AuthUser>('/api/auth/me');
  return response.data;
}

export async function updateMe(payload: UpdateProfilePayload): Promise<AuthUser> {
  const response = await apiClient.patch<AuthUser>('/api/auth/me', payload);
  return response.data;
}

export async function logout(refreshToken: string): Promise<LogoutResponse> {
  const response = await apiClient.post<LogoutResponse>('/api/auth/logout', {
    refreshToken,
  });
  return response.data;
}

export async function getGoogleAuthUrl(
  params?: GoogleAuthUrlParams
): Promise<GoogleAuthUrlResponse> {
  const cleanParams: Record<string, string> = {};
  if (params?.redirectUri?.trim()) cleanParams.redirectUri = params.redirectUri.trim();
  if (params?.state?.trim()) cleanParams.state = params.state.trim();

  const response = await apiClient.get<GoogleAuthUrlResponse>('/api/auth/google/url', {
    params: cleanParams,
  });
  return response.data;
}

export async function loginWithGoogle(payload: GoogleLoginPayload): Promise<AuthTokens> {
  const cleanBody: Record<string, string> = {};
  if (typeof payload.code === 'string' && payload.code.trim()) {
    cleanBody.code = payload.code.trim();
  }
  if (typeof payload.redirectUri === 'string' && payload.redirectUri.trim()) {
    cleanBody.redirectUri = payload.redirectUri.trim();
  }
  if (typeof payload.idToken === 'string' && payload.idToken.trim()) {
    cleanBody.idToken = payload.idToken.trim();
  }

  const response = await apiClient.post<AuthTokens>('/api/auth/google', cleanBody);
  return response.data;
}

export async function getPublicUserProfile(id: string): Promise<PublicUserProfile> {
  const response = await apiClient.get<PublicUserProfile>(
    `/api/users/${encodeURIComponent(id)}/public`
  );
  return response.data;
}

