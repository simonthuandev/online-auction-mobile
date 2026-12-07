import React from 'react';
import { ErrorBoundary } from '../../../components';
import AuctionListScreen from './AuctionListScreen';

export default function AuctionsScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Danh sách đấu giá">
      <AuctionListScreen />
    </ErrorBoundary>
  );
}
