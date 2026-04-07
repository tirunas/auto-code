import { useParams } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { useNotifications } from '../hooks/useNotifications'

export function Notifications() {
  const { id: projectId } = useParams<{ id: string }>()
  const { notifications, markRead, markAllRead } = useNotifications(projectId!)

  const items = notifications.data ?? []
  const hasUnread = items.some(n => !n.read)

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1
            className="text-3xl font-bold"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', color: 'var(--foreground)' }}
          >
            Notifications
          </h1>
          {hasUnread && (
            <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>
              {items.filter(n => !n.read).length} unread
            </p>
          )}
        </div>
        {hasUnread && (
          <button
            onClick={() => markAllRead.mutate()}
            className="text-xs px-3 py-1.5 rounded transition-all"
            style={{
              fontFamily: 'var(--font-mono)',
              color: 'var(--muted-foreground)',
              background: 'var(--secondary)',
              border: '1px solid var(--border)',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'rgba(0,210,255,0.4)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)'; e.currentTarget.style.borderColor = 'var(--border)' }}
          >
            mark all read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div
          className="text-center py-24 rounded-xl"
          style={{ border: '1px dashed var(--border)', background: 'var(--card)' }}
        >
          <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map(notification => (
            <div
              key={notification.id}
              className="p-4 rounded-lg cursor-pointer transition-all"
              style={{
                background: notification.read ? 'var(--card)' : 'rgba(0,210,255,0.04)',
                border: notification.read ? '1px solid var(--border)' : '1px solid rgba(0,210,255,0.2)',
              }}
              onClick={() => !notification.read && markRead.mutate(notification.id)}
              onMouseEnter={e => { e.currentTarget.style.borderColor = notification.read ? 'rgba(0,210,255,0.2)' : 'rgba(0,210,255,0.4)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = notification.read ? 'var(--border)' : 'rgba(0,210,255,0.2)' }}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm leading-relaxed" style={{ color: 'var(--foreground)' }}>
                  {notification.message}
                </p>
                {!notification.read && (
                  <div
                    className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                    style={{ background: 'var(--primary)', boxShadow: '0 0 6px rgba(0,210,255,0.6)' }}
                  />
                )}
              </div>
              <p
                className="text-xs mt-2"
                style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}
              >
                {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
