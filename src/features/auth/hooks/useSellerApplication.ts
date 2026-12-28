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
import { store, useAppDispatch, type AppDispatch } from '../../../store';
import { setUser } from '../../../store/authSlice';
import { authKeys } from './useAuth';

export const sellerApplicationKeys = {
  all: ['sellerApplication'] as const,
  me: () => [...sellerApplicationKeys.all, 'me'] as const,
};

let roleRefreshPromise: Promise<AuthUser | null> | null = null;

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
      return user;
    } finally {
      roleRefreshPromise = null;
    }
  })();

  return roleRefreshPromise;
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

