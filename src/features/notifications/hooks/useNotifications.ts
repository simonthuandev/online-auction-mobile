import { useCallback, useEffect, useMemo } from 'react';
import {
  InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  type Notification,
  type NotificationPage,
} from '../../../api/notification.api';
import type { AppApiError } from '../../../api/client';
import { showToast } from '../../../components';
import { tokenStorage } from '../../../storage/tokenStorage';
import { store, useAppDispatch, useAppSelector } from '../../../store';
import { setUnreadNotificationCount } from '../../../store/uiSlice';
import { isDemoNotification } from '../utils/notificationHelper';

export type NotificationFilter = 'ALL' | 'UNREAD';

const PAGE_SIZE = 20;

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (filter: NotificationFilter) => [...notificationKeys.lists(), { filter }] as const,
  unreadCount: () => [...notificationKeys.all, 'unreadCount'] as const,
};

/**
 * Resolves whether the app currently has an authenticated session or stored token.
 * Works seamlessly both alongside MOB-AUTH-01 (Redux) and during standalone testing.
 */
export function useNotificationAuthState() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  const tokenQuery = useQuery<boolean>({
    queryKey: ['auth', 'hasAccessToken'],
    queryFn: async () => {
      try {
        const token = await tokenStorage.getAccessToken();
        return Boolean(token);
      } catch {
        return false;
      }
    },
    enabled: !isAuthenticated,
    staleTime: 0,
  });

  const {
    data: hasStoredToken,
    isPending: isTokenCheckPending,
    refetch: refetchTokenPresence,
  } = tokenQuery;

  const refreshTokenPresence = useCallback(async (): Promise<boolean> => {
    if (isAuthenticated) {
      return true;
    }
    const result = await refetchTokenPresence();
    return Boolean(result.data);
  }, [isAuthenticated, refetchTokenPresence]);

  const canFetch = isAuthenticated || Boolean(hasStoredToken);

  return {
    canFetch,
    isCheckingAuth: !isAuthenticated && isTokenCheckPending,
    refreshTokenPresence,
  };
}

/**
 * Infinite-scroll query for GET /api/notifications with ALL / UNREAD filtering.
 */
export function useNotificationsInfiniteQuery(filter: NotificationFilter, enabled: boolean) {
  const query = useInfiniteQuery<
    NotificationPage,
    AppApiError,
    InfiniteData<NotificationPage, number>,
    ReturnType<typeof notificationKeys.list>,
    number
  >({
    queryKey: notificationKeys.list(filter),
    initialPageParam: 1,
    enabled,
    queryFn: ({ pageParam }) =>
      getNotifications({
        page: pageParam,
        pageSize: PAGE_SIZE,
        status: filter === 'UNREAD' ? 'UNREAD' : undefined,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = (allPages ?? []).reduce(
        (sum, page) => sum + (page?.items?.length ?? 0),
        0
      );
      const total = lastPage?.total ?? 0;
      if (loadedCount < total) {
        return (lastPage?.page ?? allPages.length) + 1;
      }
      return undefined;
    },
  });

  const items = useMemo(() => {
    const seen = new Set<string>();
    const merged: Notification[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const item of page?.items ?? []) {
        if (item?.id && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }
    return merged;
  }, [query.data]);

  const total = query.data?.pages?.[0]?.total ?? 0;

  return {
    ...query,
    items,
    total,
  };
}

/**
 * Queries GET /api/notifications?status=UNREAD&pageSize=1 to get total unread count
 * and syncs it into Redux ui.unreadNotificationCount for the Bottom Tab badge.
 */
export function useUnreadNotificationCountQuery(enabled: boolean) {
  const dispatch = useAppDispatch();

  const query = useQuery<number, AppApiError>({
    queryKey: notificationKeys.unreadCount(),
    queryFn: getUnreadNotificationCount,
    enabled,
  });

  useEffect(() => {
    if (!enabled) {
      dispatch(setUnreadNotificationCount(0));
      return;
    }
    if (typeof query.data === 'number') {
      dispatch(setUnreadNotificationCount(query.data));
    }
  }, [dispatch, enabled, query.data]);

  return query;
}

export interface MarkReadVariables {
  id: string;
  wasUnread?: boolean;
  notification?: Notification;
}

interface MarkReadContext {
  previousAll?: InfiniteData<NotificationPage, number>;
  previousUnread?: InfiniteData<NotificationPage, number>;
  previousCount?: number;
  previousReduxCount: number;
  shouldDecrement: boolean;
}

/**
 * Optimistically marks a notification as read via PATCH /api/notifications/{id}/read
 * and keeps both query caches and Redux unreadNotificationCount synchronized.
 */
export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation<Notification, AppApiError, MarkReadVariables, MarkReadContext>({
    mutationFn: async ({ id, notification }) => {
      if (isDemoNotification(notification)) {
        return {
          ...(notification as Notification),
          isRead: true,
        };
      }
      return markNotificationAsRead(id);
    },
    onMutate: async ({ id, wasUnread }) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });

      const previousAll = queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
        notificationKeys.list('ALL')
      );
      const previousUnread = queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
        notificationKeys.list('UNREAD')
      );
      const previousCount = queryClient.getQueryData<number>(notificationKeys.unreadCount());
      const previousReduxCount = store.getState().ui.unreadNotificationCount;

      const foundInAll = previousAll?.pages.some((p) =>
        (p.items ?? []).some((n) => n.id === id && !n.isRead)
      );
      const foundInUnread = previousUnread?.pages.some((p) =>
        (p.items ?? []).some((n) => n.id === id && !n.isRead)
      );
      const shouldDecrement = Boolean(wasUnread ?? foundInAll ?? foundInUnread);

      if (previousAll) {
        queryClient.setQueryData<InfiniteData<NotificationPage, number>>(
          notificationKeys.list('ALL'),
          {
            ...previousAll,
            pages: previousAll.pages.map((page) => ({
              ...page,
              items: (page.items ?? []).map((item) =>
                item.id === id ? { ...item, isRead: true } : item
              ),
            })),
          }
        );
      }

      if (previousUnread) {
        queryClient.setQueryData<InfiniteData<NotificationPage, number>>(
          notificationKeys.list('UNREAD'),
          {
            ...previousUnread,
            pages: previousUnread.pages.map((page) => {
              const filtered = (page.items ?? []).filter((item) => item.id !== id);
              const removed = (page.items?.length ?? 0) - filtered.length;
              return {
                ...page,
                items: filtered,
                total: Math.max(0, (page.total ?? 0) - (removed > 0 ? removed : shouldDecrement ? 1 : 0)),
              };
            }),
          }
        );
      }

      if (shouldDecrement) {
        const nextCount = Math.max(0, (previousCount ?? previousReduxCount) - 1);
        queryClient.setQueryData<number>(notificationKeys.unreadCount(), nextCount);
        dispatch(setUnreadNotificationCount(nextCount));
      }

      return {
        previousAll,
        previousUnread,
        previousCount,
        previousReduxCount,
        shouldDecrement,
      };
    },
    onError: (error, _variables, context) => {
      // If BE returns 404 (e.g. non-persisted notification or removed item), keep local read state
      if (error?.status === 404) {
        return;
      }

      if (context?.previousAll) {
        queryClient.setQueryData(notificationKeys.list('ALL'), context.previousAll);
      }
      if (context?.previousUnread) {
        queryClient.setQueryData(notificationKeys.list('UNREAD'), context.previousUnread);
      }
      if (typeof context?.previousCount === 'number') {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.previousCount);
      }
      if (context) {
        dispatch(setUnreadNotificationCount(context.previousReduxCount));
      }

      showToast({
        type: 'error',
        title: 'Không thể cập nhật thông báo',
        message: error?.message || 'Vui lòng thử lại sau.',
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
    },
  });
}
