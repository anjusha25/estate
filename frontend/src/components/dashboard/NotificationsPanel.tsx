import { Bell, CheckCheck } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useNotifications } from '@/hooks/useNotifications';
import type { StatusTone } from '@/types/common';
import type { NotificationVariant } from '@/types/notification';

const VARIANT_TONE: Record<NotificationVariant, StatusTone> = {
  success: 'success',
  info: 'info',
  warning: 'warning',
  error: 'danger',
};

export function NotificationsPanel({ title = 'Notifications' }: { title?: string }) {
  const { items, unreadCount, markRead, markAllRead } = useNotifications();

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            <CardTitle>{title}</CardTitle>
          </div>
          <CardDescription>
            {unreadCount > 0 ? `${unreadCount} unread alert(s)` : 'All caught up'}
          </CardDescription>
        </div>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={markAllRead} className="h-7 px-2 text-xs">
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-2.5">
        {items.slice(0, 4).map((item) => (
          <div
            key={item.id}
            onClick={() => !item.read && markRead(item.id)}
            className={`cursor-pointer rounded-lg border p-3 transition-colors ${
              item.read
                ? 'border-border bg-background opacity-80'
                : 'border-primary/25 bg-primary-soft/30'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">{item.title}</p>
              <StatusBadge
                label={item.read ? 'Read' : 'New'}
                tone={item.read ? 'neutral' : VARIANT_TONE[item.variant]}
                showDot={!item.read}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{item.message}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
