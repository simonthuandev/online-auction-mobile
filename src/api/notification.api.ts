import { apiClient } from './client';
import type { components, operations } from '../contracts/api.generated';

export type Notification = components['schemas']['Notification'];
export type NotificationPage = components['schemas']['NotificationPage'];
export type NotificationType = Notification['type'];

export type NotificationStatusFilter = 'UNREAD' | 'READ';

export type GetNotificationsParams =
  operations['notification_get__api_notifications']['parameters']['query'];

/**
 * Fetches paginated notifications for the authenticated user (createdAt desc on BE).
 */
export async function getNotifications(
  params?: GetNotificationsParams
): Promise<NotificationPage> {
  const response = await apiClient.get<NotificationPage>('/api/notifications', {
    params,
  });

  const data = response.data;
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    page: typeof data?.page === 'number' ? data.page : params?.page ?? 1,
    pageSize: typeof data?.pageSize === 'number' ? data.pageSize : params?.pageSize ?? 20,
    total: typeof data?.total === 'number' ? data.total : 0,
  };
}

/**
 * Fetches unread count efficiently via pageSize=1 and reading response.total.
 */
export async function getUnreadNotificationCount(): Promise<number> {
  const page = await getNotifications({
    status: 'UNREAD',
    page: 1,
    pageSize: 1,
  });
  return Math.max(0, page.total ?? 0);
}

/**
 * Marks a single notification as read (idempotent on BE).
 */
export async function markNotificationAsRead(id: string): Promise<Notification> {
  const response = await apiClient.patch<Notification>(
    `/api/notifications/${encodeURIComponent(id)}/read`
  );
  return response.data;
}

/**
 * Marks all unread notifications as read for the authenticated user.
 */
export async function markAllNotificationsRead(): Promise<{ updatedCount: number }> {
  const response = await apiClient.patch<{ updatedCount: number }>(
    '/api/notifications/read-all'
  );
  return {
    updatedCount:
      typeof response.data?.updatedCount === 'number'
        ? response.data.updatedCount
        : 0,
  };
}

/**
 * Deletes a single notification for the authenticated user.
 */
export async function deleteNotification(id: string): Promise<{ deleted: boolean }> {
  const response = await apiClient.delete<{ deleted: boolean }>(
    `/api/notifications/${encodeURIComponent(id)}`
  );
  return {
    deleted: Boolean(response.data?.deleted),
  };
}

/**
 * Deletes all notifications for the authenticated user.
 */
export async function deleteAllNotifications(): Promise<{ deletedCount: number }> {
  const response = await apiClient.delete<{ deletedCount: number }>(
    '/api/notifications'
  );
  return {
    deletedCount:
      typeof response.data?.deletedCount === 'number'
        ? response.data.deletedCount
        : 0,
  };
}

