import { apiClient } from './client';
import type { components, operations } from '../contracts/api.generated';

export type AuthUser = components['schemas']['User'];
export type AuthTokens = components['schemas']['Tokens'];

export type LoginPayload = NonNullable<
  operations['auth_post__api_auth_login']['requestBody']
>['content']['application/json'];

export type RegisterPayload = NonNullable<
  operations['auth_post__api_auth_register']['requestBody']
>['content']['application/json'];

export type UpdateProfilePayload = NonNullable<
  operations['auth_patch__api_auth_me']['requestBody']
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

