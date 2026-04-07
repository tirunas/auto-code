import { useParams } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { useNotifications } from '../hooks/useNotifications'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function Notifications() {
  const { id: projectId } = useParams<{ id: string }>()
  const { notifications, markRead, markAllRead } = useNotifications(projectId!)

  const items = notifications.data ?? []

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {items.some(n => !n.read) && (
          <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
            Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">No notifications yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map(notification => (
            <div
              key={notification.id}
              className={cn(
                'p-4 rounded-lg border cursor-pointer transition-colors',
                notification.read ? 'bg-background' : 'bg-muted/40 border-primary/30'
              )}
              onClick={() => !notification.read && markRead.mutate(notification.id)}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm">{notification.message}</p>
                {!notification.read && (
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1" />
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
