import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type SocketConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface UiState {
  isOffline: boolean;
  activeAuctionId: string | null;
  auctionSocketStatus: SocketConnectionStatus;
  notifSocketStatus: SocketConnectionStatus;
  unreadNotificationCount: number;
}

const initialState: UiState = {
  isOffline: false,
  activeAuctionId: null,
  auctionSocketStatus: 'disconnected',
  notifSocketStatus: 'disconnected',
  unreadNotificationCount: 0,
};

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setOffline: (state, action: PayloadAction<boolean>) => {
      state.isOffline = action.payload;
    },
    setActiveAuctionId: (state, action: PayloadAction<string | null>) => {
      state.activeAuctionId = action.payload;
    },
    setAuctionSocketStatus: (state, action: PayloadAction<SocketConnectionStatus>) => {
      state.auctionSocketStatus = action.payload;
    },
    setNotifSocketStatus: (state, action: PayloadAction<SocketConnectionStatus>) => {
      state.notifSocketStatus = action.payload;
    },
    setUnreadNotificationCount: (state, action: PayloadAction<number>) => {
      state.unreadNotificationCount = Math.max(0, action.payload);
    },
  },
});

export const {
  setOffline,
  setActiveAuctionId,
  setAuctionSocketStatus,
  setNotifSocketStatus,
  setUnreadNotificationCount,
} = uiSlice.actions;
export default uiSlice.reducer;
