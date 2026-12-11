import React from 'react';
import { ErrorBoundary } from '../../../components';
import OrderListScreen from './OrderListScreen';

export default function OrdersScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Đơn hàng">
      <OrderListScreen />
    </ErrorBoundary>
  );
}
