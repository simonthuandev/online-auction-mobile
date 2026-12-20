import { useEffect, useRef } from 'react';
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getMe,
  getPublicUserProfile,
  login,
  logout,
  register,
  updateMe,
  type AuthTokens,
  type AuthUser,
  type LoginPayload,
  type PublicUserProfile,
  type RegisterPayload,
  type UpdateProfilePayload,
} from '../../../api/auth.api';
import { AppApiError } from '../../../api/client';
import { showToast } from '../../../components';
import { connectSockets, disconnectSockets } from '../../../lib/socket';
import { tokenStorage } from '../../../storage/tokenStorage';
import { store, useAppDispatch, type AppDispatch } from '../../../store';
import { clearAuth, setAuth, setUser } from '../../../store/authSlice';

export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
  publicUser: (id: string) => [...authKeys.all, 'publicUser', id] as const,
};

export function usePublicUserQuery(userId: string | null | undefined) {
  const cleanId = userId?.trim() ?? '';
  return useQuery<PublicUserProfile, AppApiError>({
    queryKey: authKeys.publicUser(cleanId),
    queryFn: () => getPublicUserProfile(cleanId),
    enabled: Boolean(cleanId),
    staleTime: 60_000,
    retry: 1,
  });
}

export async function clearLocalAuthSession(qc: QueryClient): Promise<void> {
  await tokenStorage.clearTokens();
  store.dispatch(clearAuth());
  disconnectSockets();
  qc.clear();
}

/**
 * Bootstraps authentication session on app startup:
 * reads SecureStore tokens -> calls GET /api/auth/me (interceptor auto-refreshes if expired)
 * -> updates Redux auth state so RootNavigator routes to MainTabs or AuthStack.
 */
export function useAuthBootstrap(): void {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (hasStartedRef.current) {
      return;
    }
    hasStartedRef.current = true;

    let isMounted = true;

    const bootstrap = async () => {
      try {
        const { accessToken, refreshToken } = await tokenStorage.getTokens();
        if (!accessToken && !refreshToken) {
          if (isMounted) {
            dispatch(clearAuth());
          }
          return;
        }

        const user = await getMe();
        if (!isMounted) {
          return;
        }

        if (user?.isActive === false) {
          await clearLocalAuthSession(queryClient);
          showToast({
            type: 'error',
            title: 'Tài khoản bị khóa',
            message: 'Tài khoản của bạn hiện không hoạt động. Vui lòng liên hệ quản trị viên.',
          });
          return;
        }

        queryClient.setQueryData(authKeys.me(), user);
        dispatch(setAuth({ user }));
        await connectSockets().catch((err) => {
          console.warn('[useAuthBootstrap] Socket connect warning:', err);
        });
      } catch (err) {
        if (!isMounted) {
          return;
        }

        const apiErr = err as AppApiError | undefined;
        const isAuthRejected = apiErr?.status === 401 || apiErr?.status === 403;

        if (isAuthRejected) {
          await clearLocalAuthSession(queryClient);
        } else {
          // Network/server unavailable: exit Splash safely without crashing or wiping valid tokens
          dispatch(clearAuth());
        }
      }
    };

    void bootstrap();

    return () => {
      isMounted = false;
    };
  }, [dispatch, queryClient]);
}

/**
 * Fetches current user profile from GET /api/auth/me and keeps Redux auth.user synchronized.
 */
export function useMeQuery(enabled: boolean) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const query = useQuery<AuthUser, AppApiError>({
    queryKey: authKeys.me(),
    queryFn: getMe,
    enabled,
  });

  useEffect(() => {
    if (!query.data) {
      return;
    }

    if (query.data.isActive === false) {
      void clearLocalAuthSession(queryClient).then(() => {
        showToast({
          type: 'error',
          title: 'Tài khoản bị khóa',
          message: 'Phiên đăng nhập đã kết thúc do tài khoản bị vô hiệu hóa.',
        });
      });
      return;
    }

    dispatch(setUser(query.data));
  }, [dispatch, query.data, queryClient]);

  return query;
}

/**
 * Completes an authenticated session from tokens:
 * persists tokens in SecureStore -> verifies active user via GET /api/auth/me
 * -> seeds query cache, updates Redux auth state, and connects authenticated sockets.
 */
export async function completeSessionFromTokens(
  tokens: AuthTokens,
  queryClient: QueryClient,
  dispatch: AppDispatch
): Promise<AuthUser> {
  if (!tokens?.accessToken || !tokens?.refreshToken) {
    throw new AppApiError(
      'Phản hồi đăng nhập không hợp lệ từ máy chủ.',
      'INVALID_LOGIN_RESPONSE'
    );
  }

  await tokenStorage.setTokens(tokens);

  try {
    const user = await getMe();
    if (user?.isActive === false) {
      await clearLocalAuthSession(queryClient);
      throw new AppApiError(
        'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
        'ACCOUNT_DISABLED',
        401
      );
    }

    queryClient.setQueryData(authKeys.me(), user);
    dispatch(setAuth({ user }));
    await connectSockets().catch((err) => {
      console.warn('[completeSessionFromTokens] Socket connect warning:', err);
    });
    return user;
  } catch (err) {
    await tokenStorage.clearTokens();
    dispatch(clearAuth());
    throw err;
  }
}

/**
 * Logs in via POST /api/auth/login -> stores tokens in SecureStore -> loads GET /api/auth/me
 * -> syncs Redux & reconnects authenticated sockets.
 */
export function useLoginMutation() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  return useMutation<AuthUser, AppApiError, LoginPayload>({
    mutationFn: async (payload) => {
      const tokens = await login(payload);
      return completeSessionFromTokens(tokens, queryClient, dispatch);
    },
  });
}

/**
 * Registers a new user via POST /api/auth/register (returns User, no tokens).
 */
export function useRegisterMutation() {
  return useMutation<AuthUser, AppApiError, RegisterPayload>({
    mutationFn: (payload) => register(payload),
  });
}

/**
 * Updates user profile (name, avatarUrl) via PATCH /api/auth/me.
 */
export function useUpdateProfileMutation() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  return useMutation<AuthUser, AppApiError, UpdateProfilePayload>({
    mutationFn: (payload) => updateMe(payload),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authKeys.me(), updatedUser);
      dispatch(setUser(updatedUser));
    },
  });
}

/**
 * Logs out cleanly: sends { refreshToken } to POST /api/auth/logout before clearing
 * SecureStore, Redux auth state, both sockets, and TanStack Query cache.
 */
export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation<void, AppApiError, void>({
    mutationFn: async () => {
      const refreshToken = await tokenStorage.getRefreshToken();
      try {
        if (refreshToken) {
          await logout(refreshToken);
        }
      } catch (err) {
        // Proceed with local cleanup even if network fails or token is already revoked
        console.warn('[useLogoutMutation] Logout API warning:', err);
      } finally {
        await clearLocalAuthSession(queryClient);
      }
    },
  });
}

