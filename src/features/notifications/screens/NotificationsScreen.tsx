import React from 'react';
import { ErrorBoundary } from '../../../components';
import NotificationListScreen from './NotificationListScreen';

export default function NotificationsScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Trung tâm thông báo">
      <NotificationListScreen />
    </ErrorBoundary>
  );
}
