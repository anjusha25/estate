export type NotificationVariant = 'info' | 'success' | 'warning' | 'error';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  variant: NotificationVariant;
  createdAt: string;
  read: boolean;
  link?: string;
}
