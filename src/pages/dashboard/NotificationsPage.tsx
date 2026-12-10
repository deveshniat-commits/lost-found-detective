import { useState } from 'react';
import { Bell, CheckCheck, Info } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DemoBanner } from '../../components/ui/DemoBanner';
import { useDemoApp } from '../../context/DemoAppContext';

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useDemoApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visibleNotifications = notifications.filter((item) =>
    filter === 'unread' ? !item.read : true
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review sample system alerts and local activity updates from this browser
            session.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<CheckCheck className="h-4 w-4" />}
          disabled={unreadCount === 0}
          onClick={markAllNotificationsRead}
        >
          Mark All Read ({unreadCount})
        </Button>
      </div>

      <DemoBanner
        title="Sample & Local Session Notifications"
        message="Real-time push, email, and Telegram alerts are reserved for later phases. Here you can inspect sample alerts and mark items read locally."
      />

      <div className="flex items-center gap-2">
        <Button
          variant={filter === 'all' ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setFilter('all')}
        >
          All ({notifications.length})
        </Button>
        <Button
          variant={filter === 'unread' ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setFilter('unread')}
        >
          Unread ({unreadCount})
        </Button>
      </div>

      {visibleNotifications.length === 0 ? (
        <Card className="py-12 text-center">
          <Bell className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-900">
            No unread notifications
          </p>
          <p className="mt-1 text-sm text-slate-600">
            You are all caught up on sample and session alerts.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleNotifications.map((item) => (
            <Card
              key={item.id}
              padding="sm"
              className={
                item.read
                  ? 'bg-white'
                  : 'border-blue-200 bg-blue-50/40'
              }
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.read
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-blue-100 text-blue-600'
                    }`}
                  >
                    <Info className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </h2>
                      {!item.read && <Badge variant="blue">Unread</Badge>}
                      <Badge variant={item.isSample ? 'neutral' : 'violet'}>
                        {item.isSample ? 'Sample Alert' : 'Local Session'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                    <p className="mt-1.5 text-xs text-slate-400">{item.timestamp}</p>
                  </div>
                </div>

                {!item.read && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => markNotificationRead(item.id)}
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
