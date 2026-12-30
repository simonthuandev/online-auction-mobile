import { useEffect, useRef } from 'react';
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createSellerApplication,
  getMe,
  getMySellerApplication,
  type AuthUser,
  type CreateSellerApplicationPayload,
  type SellerApplication,
} from '../../../api/auth.api';
import { AppApiError, refreshAccessToken } from '../../../api/client';
import { showToast } from '../../../components';
import { resetToAuthLogin } from '../../../navigation/navigationRef';
import { tokenStorage } from '../../../storage/tokenStorage';
import { store, useAppDispatch, type AppDispatch } from '../../../store';
import { setUser } from '../../../store/authSlice';
import { authKeys, clearLocalAuthSession } from './useAuth';

export const sellerApplicationKeys = {
  all: ['sellerApplication'] as const,
  me: () => [...sellerApplicationKeys.all, 'me'] as const,
};

let roleRefreshPromise: Promise<AuthUser | null> | null = null;
let roleSyncPromise: Promise<boolean> | null = null;
let lastRoleSyncAt = 0;

const ROLE_SYNC_MIN_INTERVAL_MS = 15_000;

function getRoleDisplayLabel(role: AuthUser['role'] | undefined): string {
  if (role === 'SELLER') return 'Người bán';
  if (role === 'ADMIN') return 'Quản trị viên';
  return 'Thành viên';
}

/**
 * After an APPROVED seller application:
 * POST /api/auth/refresh (returns only { accessToken, refreshToken }; new role lives in JWT)
 * -> GET /api/auth/me -> sync Redux authSlice + query cache without logging out.
 * Single-flight to avoid duplicate refreshes from socket + screen at the same time.
 */
export function refreshSessionRole(
  queryClient: QueryClient,
  dispatch: AppDispatch
): Promise<AuthUser | null> {
  if (roleRefreshPromise) {
    return roleRefreshPromise;
  }

  roleRefreshPromise = (async () => {
    try {
      const newAccessToken = await refreshAccessToken();
      if (!newAccessToken) {
        return null;
      }
      const user = await getMe();
      queryClient.setQueryData(authKeys.me(), user);
      dispatch(setUser(user));
      lastRoleSyncAt = Date.now();
      return user;
    } finally {
      roleRefreshPromise = null;
    }
  })();

  return roleRefreshPromise;
}

export interface SyncSessionRoleOptions {
  force?: boolean;
  silent?: boolean;
}

/**
 * Checks GET /api/auth/me (throttled 15s + single-flight) and rotates JWT tokens + updates
 * Redux/Socket whenever an Admin changes the current user's role (upgrade or downgrade).
 */
export function syncSessionRoleIfChanged(
  queryClient: QueryClient,
  dispatch: AppDispatch,
  options?: SyncSessionRoleOptions
): Promise<boolean> {
  const now = Date.now();
  if (!options?.force && now - lastRoleSyncAt < ROLE_SYNC_MIN_INTERVAL_MS) {
    return Promise.resolve(false);
  }

  if (roleSyncPromise) {
    return roleSyncPromise;
  }

  roleSyncPromise = (async () => {
    try {
      const token = await tokenStorage.getAccessToken();
      if (!token) {
        return false;
      }

      lastRoleSyncAt = Date.now();
      const prevUser = store.getState().auth.user;
      const me = await getMe();

      if (me?.isActive === false) {
        await clearLocalAuthSession(queryClient);
        showToast({
          type: 'error',
          title: 'Tài khoản bị khóa',
          message: 'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động.',
        });
        resetToAuthLogin();
        return false;
      }

      const roleChanged = Boolean(prevUser?.role && prevUser.role !== me.role);

      if (roleChanged) {
        try {
          await refreshAccessToken();
        } catch {
          // Still sync profile state even if token refresh fails transiently
        }
      }

      if (
        !prevUser ||
        prevUser.role !== me.role ||
        prevUser.name !== me.name ||
        prevUser.avatarUrl !== me.avatarUrl
      ) {
        dispatch(setUser(me));
      }
      queryClient.setQueryData(authKeys.me(), me);

      if (roleChanged && !options?.silent) {
        showToast({
          type: me.role === 'SELLER' ? 'success' : 'info',
          title: 'Cập nhật vai trò tài khoản',
          message: `Vai trò tài khoản của bạn đã được cập nhật thành ${getRoleDisplayLabel(me.role)}.`,
        });
      }

      return roleChanged;
    } catch {
      return false;
    } finally {
      roleSyncPromise = null;
    }
  })();

  return roleSyncPromise;
}

/**
 * GET /api/seller-applications/me (null when 404 = never applied).
 * Auto-upgrades session role when the application is APPROVED but Redux still says USER.
 */
export function useMySellerApplicationQuery(enabled: boolean) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const hasRefreshedRef = useRef(false);

  const query = useQuery<SellerApplication | null, AppApiError>({
    queryKey: sellerApplicationKeys.me(),
    queryFn: getMySellerApplication,
    enabled,
    staleTime: 10_000,
    retry: 1,
  });

  const status = query.data?.status;

  useEffect(() => {
    if (status !== 'APPROVED' || hasRefreshedRef.current) {
      return;
    }
    const currentRole = store.getState().auth.user?.role;
    if (currentRole !== 'USER') {
      return;
    }
    hasRefreshedRef.current = true;
    void refreshSessionRole(queryClient, dispatch)
      .then((user) => {
        if (user?.role === 'SELLER') {
          showToast({
            type: 'success',
            title: 'Bạn đã trở thành Người bán',
            message: 'Tài khoản đã được nâng cấp. Tạo sản phẩm và phiên đấu giá trên cổng Web.',
          });
        }
      })
      .catch((err) => {
        hasRefreshedRef.current = false;
        console.warn('[useMySellerApplicationQuery] Role refresh warning:', err);
      });
  }, [dispatch, queryClient, status]);

  return query;
}

export function useCreateSellerApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation<SellerApplication, AppApiError, CreateSellerApplicationPayload>({
    mutationFn: (payload) => createSellerApplication(payload),
    onSuccess: (application) => {
      queryClient.setQueryData(sellerApplicationKeys.me(), application);
    },
  });
}

