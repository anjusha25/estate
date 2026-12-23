import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  addNotification,
  dismissToast,
  markAllNotificationsRead,
  markNotificationRead,
  pushToast,
  removeNotification,
} from '@/store/slices/notificationSlice';
import type { NotificationVariant } from '@/types/notification';

export function useNotifications() {
  const dispatch = useAppDispatch();
  const { items, toasts } = useAppSelector((state) => state.notifications);

  const unreadCount = items.filter((item) => !item.read).length;

  const notify = useCallback(
    (title: string, message?: string, variant: NotificationVariant = 'info') => {
      dispatch(pushToast({ title, message, variant }));
    },
    [dispatch]
  );

  const addInboxItem = useCallback(
    (title: string, message: string, variant: NotificationVariant = 'info') => {
      dispatch(addNotification({ title, message, variant }));
    },
    [dispatch]
  );

  return {
    items,
    toasts,
    unreadCount,
    notify,
    addInboxItem,
    markRead: (id: string) => dispatch(markNotificationRead(id)),
    markAllRead: () => dispatch(markAllNotificationsRead()),
    removeItem: (id: string) => dispatch(removeNotification(id)),
    dismissToast: (id: string) => dispatch(dismissToast(id)),
  };
}
