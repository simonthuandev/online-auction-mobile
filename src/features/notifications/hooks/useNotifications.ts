import { useCallback, useEffect, useMemo } from 'react';
import {
  InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  deleteAllNotifications,
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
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

export type NotificationFilter = 'ALL' | 'UNREAD' | 'READ';

const PAGE_SIZE = 20;

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (filter: NotificationFilter) => [...notificationKeys.lists(), { filter }] as const,
  unreadCount: () => [...notificationKeys.all, 'unreadCount'] as const,
};

function clearInfinitePages(
  existing: InfiniteData<NotificationPage, number> | undefined
): InfiniteData<NotificationPage, number> | undefined {
  if (!existing || !existing.pages?.length) return existing;
  return {
    ...existing,
    pages: existing.pages.map((page) => ({
      ...page,
      items: [],
      total: 0,
    })),
  };
}

function removeFromInfinitePages(
  existing: InfiniteData<NotificationPage, number> | undefined,
  targetId: string
): { next: InfiniteData<NotificationPage, number> | undefined; removedCount: number } {
  if (!existing || !existing.pages?.length) {
    return { next: existing, removedCount: 0 };
  }
  let removedTotal = 0;
  const pages = existing.pages.map((page) => {
    const before = page.items ?? [];
    const filtered = before.filter((item) => item.id !== targetId);
    const removed = before.length - filtered.length;
    removedTotal += removed;
    return {
      ...page,
      items: filtered,
      total: page.total,
    };
  });

  if (removedTotal === 0) {
    return { next: existing, removedCount: 0 };
  }

  return {
    next: {
      ...existing,
      pages: pages.map((page) => ({
        ...page,
        total: Math.max(0, (page.total ?? 0) - removedTotal),
      })),
    },
    removedCount: removedTotal,
  };
}

/**
 * Resolves whether the app currently has an authenticated session or stored token.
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
 * Infinite-scroll query for GET /api/notifications with ALL / UNREAD / READ filtering.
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
        status: filter === 'ALL' ? undefined : filter,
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

interface NotificationCacheSnapshot {
  previousAll?: InfiniteData<NotificationPage, number>;
  previousUnread?: InfiniteData<NotificationPage, number>;
  previousRead?: InfiniteData<NotificationPage, number>;
  previousCount?: number;
  previousReduxCount: number;
}

function captureSnapshot(
  queryClient: ReturnType<typeof useQueryClient>
): NotificationCacheSnapshot {
  return {
    previousAll: queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
      notificationKeys.list('ALL')
    ),
    previousUnread: queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
      notificationKeys.list('UNREAD')
    ),
    previousRead: queryClient.getQueryData<InfiniteData<NotificationPage, number>>(
      notificationKeys.list('READ')
    ),
    previousCount: queryClient.getQueryData<number>(notificationKeys.unreadCount()),
    previousReduxCount: store.getState().ui.unreadNotificationCount,
  };
}

function restoreSnapshot(
  queryClient: ReturnType<typeof useQueryClient>,
  dispatch: ReturnType<typeof useAppDispatch>,
  context: NotificationCacheSnapshot | undefined
) {
  if (!context) return;
  if (context.previousAll) {
    queryClient.setQueryData(notificationKeys.list('ALL'), context.previousAll);
  }
  if (context.previousUnread) {
    queryClient.setQueryData(notificationKeys.list('UNREAD'), context.previousUnread);
  }
  if (context.previousRead) {
    queryClient.setQueryData(notificationKeys.list('READ'), context.previousRead);
  }
  if (typeof context.previousCount === 'number') {
    queryClient.setQueryData(notificationKeys.unreadCount(), context.previousCount);
  }
  dispatch(setUnreadNotificationCount(context.previousReduxCount));
}

/**
 * Optimistically marks a notification as read via PATCH /api/notifications/{id}/read.
 */
export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation<Notification, AppApiError, MarkReadVariables, NotificationCacheSnapshot>({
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
      const snapshot = captureSnapshot(queryClient);

      const foundInAll = snapshot.previousAll?.pages.some((p) =>
        (p.items ?? []).some((n) => n.id === id && !n.isRead)
      );
      const foundInUnread = snapshot.previousUnread?.pages.some((p) =>
        (p.items ?? []).some((n) => n.id === id && !n.isRead)
      );
      const shouldDecrement = Boolean(wasUnread ?? foundInAll ?? foundInUnread);

      if (snapshot.previousAll) {
        queryClient.setQueryData<InfiniteData<NotificationPage, number>>(
          notificationKeys.list('ALL'),
          {
            ...snapshot.previousAll,
            pages: snapshot.previousAll.pages.map((page) => ({
              ...page,
              items: (page.items ?? []).map((item) =>
                item.id === id ? { ...item, isRead: true } : item
              ),
            })),
          }
        );
      }

      if (snapshot.previousUnread) {
        const { next } = removeFromInfinitePages(snapshot.previousUnread, id);
        if (next) {
          queryClient.setQueryData(notificationKeys.list('UNREAD'), next);
        }
      }

      if (shouldDecrement) {
        const nextCount = Math.max(
          0,
          (snapshot.previousCount ?? snapshot.previousReduxCount) - 1
        );
        queryClient.setQueryData<number>(notificationKeys.unreadCount(), nextCount);
        dispatch(setUnreadNotificationCount(nextCount));
      }

      return snapshot;
    },
    onError: (error, _variables, context) => {
      if (error?.status === 404) {
        return;
      }
      restoreSnapshot(queryClient, dispatch, context);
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

/**
 * Marks all notifications as read via PATCH /api/notifications/read-all.
 */
export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation<
    { updatedCount: number },
    AppApiError,
    void,
    NotificationCacheSnapshot
  >({
    mutationFn: markAllNotificationsRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const snapshot = captureSnapshot(queryClient);

      if (snapshot.previousAll) {
        queryClient.setQueryData<InfiniteData<NotificationPage, number>>(
          notificationKeys.list('ALL'),
          {
            ...snapshot.previousAll,
            pages: snapshot.previousAll.pages.map((page) => ({
              ...page,
              items: (page.items ?? []).map((item) => ({ ...item, isRead: true })),
            })),
          }
        );
      }

      const clearedUnread = clearInfinitePages(snapshot.previousUnread);
      if (clearedUnread) {
        queryClient.setQueryData(notificationKeys.list('UNREAD'), clearedUnread);
      }

      queryClient.setQueryData<number>(notificationKeys.unreadCount(), 0);
      dispatch(setUnreadNotificationCount(0));

      return snapshot;
    },
    onSuccess: (result) => {
      showToast({
        type: 'success',
        title: 'Đã đánh dấu đã đọc tất cả',
        message:
          result.updatedCount > 0
            ? `Đã cập nhật ${result.updatedCount} thông báo.`
            : 'Tất cả thông báo đều đã ở trạng thái đã đọc.',
      });
    },
    onError: (error, _variables, context) => {
      restoreSnapshot(queryClient, dispatch, context);
      showToast({
        type: 'error',
        title: 'Không thể đánh dấu tất cả',
        message: error?.message || 'Vui lòng thử lại sau.',
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

/**
 * Deletes a single notification via DELETE /api/notifications/{id}.
 */
export function useDeleteNotificationMutation() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation<
    { deleted: boolean },
    AppApiError,
    { id: string; wasUnread?: boolean },
    NotificationCacheSnapshot
  >({
    mutationFn: ({ id }) => deleteNotification(id),
    onMutate: async ({ id, wasUnread }) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const snapshot = captureSnapshot(queryClient);

      const foundUnreadInAll = snapshot.previousAll?.pages.some((p) =>
        (p.items ?? []).some((n) => n.id === id && !n.isRead)
      );
      const foundInUnread = snapshot.previousUnread?.pages.some((p) =>
        (p.items ?? []).some((n) => n.id === id)
      );
      const shouldDecrement = Boolean(wasUnread ?? foundUnreadInAll ?? foundInUnread);

      const allRes = removeFromInfinitePages(snapshot.previousAll, id);
      if (allRes.next) {
        queryClient.setQueryData(notificationKeys.list('ALL'), allRes.next);
      }
      const unreadRes = removeFromInfinitePages(snapshot.previousUnread, id);
      if (unreadRes.next) {
        queryClient.setQueryData(notificationKeys.list('UNREAD'), unreadRes.next);
      }
      const readRes = removeFromInfinitePages(snapshot.previousRead, id);
      if (readRes.next) {
        queryClient.setQueryData(notificationKeys.list('READ'), readRes.next);
      }

      if (shouldDecrement) {
        const nextCount = Math.max(
          0,
          (snapshot.previousCount ?? snapshot.previousReduxCount) - 1
        );
        queryClient.setQueryData<number>(notificationKeys.unreadCount(), nextCount);
        dispatch(setUnreadNotificationCount(nextCount));
      }

      return snapshot;
    },
    onSuccess: () => {
      showToast({
        type: 'success',
        title: 'Đã xóa thông báo',
      });
    },
    onError: (error, _variables, context) => {
      if (error?.status === 404) {
        return;
      }
      restoreSnapshot(queryClient, dispatch, context);
      showToast({
        type: 'error',
        title: 'Không thể xóa thông báo',
        message: error?.message || 'Vui lòng thử lại sau.',
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

/**
 * Deletes all notifications via DELETE /api/notifications.
 */
export function useDeleteAllNotificationsMutation() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  return useMutation<
    { deletedCount: number },
    AppApiError,
    void,
    NotificationCacheSnapshot
  >({
    mutationFn: deleteAllNotifications,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const snapshot = captureSnapshot(queryClient);

      const clearedAll = clearInfinitePages(snapshot.previousAll);
      if (clearedAll) queryClient.setQueryData(notificationKeys.list('ALL'), clearedAll);
      const clearedUnread = clearInfinitePages(snapshot.previousUnread);
      if (clearedUnread) {
        queryClient.setQueryData(notificationKeys.list('UNREAD'), clearedUnread);
      }
      const clearedRead = clearInfinitePages(snapshot.previousRead);
      if (clearedRead) queryClient.setQueryData(notificationKeys.list('READ'), clearedRead);

      queryClient.setQueryData<number>(notificationKeys.unreadCount(), 0);
      dispatch(setUnreadNotificationCount(0));

      return snapshot;
    },
    onSuccess: (result) => {
      showToast({
        type: 'success',
        title: 'Đã xóa tất cả thông báo',
        message:
          result.deletedCount > 0
            ? `Đã xóa ${result.deletedCount} thông báo.`
            : 'Hộp thư thông báo hiện đang trống.',
      });
    },
    onError: (error, _variables, context) => {
      restoreSnapshot(queryClient, dispatch, context);
      showToast({
        type: 'error',
        title: 'Không thể xóa tất cả thông báo',
        message: error?.message || 'Vui lòng thử lại sau.',
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
