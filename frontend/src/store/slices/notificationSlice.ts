import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AppNotification, NotificationVariant } from '@/types/notification';

interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  variant: NotificationVariant;
}

interface NotificationState {
  items: AppNotification[];
  toasts: ToastMessage[];
}

const initialState: NotificationState = {
  items: [],
  toasts: [],
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification(state, action: PayloadAction<Omit<AppNotification, 'id' | 'createdAt' | 'read'>>) {
      state.items.unshift({
        ...action.payload,
        id: `notif-${Date.now()}`,
        createdAt: new Date().toISOString(),
        read: false,
      });
    },
    markNotificationRead(state, action: PayloadAction<string>) {
      const item = state.items.find((n) => n.id === action.payload);
      if (item) item.read = true;
    },
    markAllNotificationsRead(state) {
      state.items.forEach((n) => {
        n.read = true;
      });
    },
    removeNotification(state, action: PayloadAction<string>) {
      state.items = state.items.filter((n) => n.id !== action.payload);
    },
    pushToast(state, action: PayloadAction<Omit<ToastMessage, 'id'>>) {
      state.toasts.push({
        ...action.payload,
        id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  addNotification,
  markNotificationRead,
  markAllNotificationsRead,
  removeNotification,
  pushToast,
  dismissToast,
} = notificationSlice.actions;

export default notificationSlice.reducer;
