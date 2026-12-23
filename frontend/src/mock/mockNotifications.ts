import type { AppNotification } from '@/types/notification';

export const MOCK_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Foundation Architecture Ready',
    message: 'All 11 division routes and 6 user category workspaces are registered.',
    variant: 'success',
    createdAt: '2026-12-22T09:00:00Z',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'API Client Configured',
    message: 'Axios service layer is prepared for future Django REST Framework integration.',
    variant: 'info',
    createdAt: '2026-12-22T08:30:00Z',
    read: false,
  },
  {
    id: 'notif-3',
    title: 'Role Preview Mode',
    message: 'Use the role switcher in the top bar to test dynamic sidebar navigation.',
    variant: 'warning',
    createdAt: '2026-12-22T08:00:00Z',
    read: true,
  },
];
