import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { notificationsApi } from '../lib/api'

interface Props {
  projectId?: string
}

export function NotificationBell({ projectId }: Props) {
  const { data: count = 0 } = useQuery({
    queryKey: ['notifications', 'unread', projectId],
    queryFn: () => projectId ? notificationsApi.unreadCount(projectId) : Promise.resolve(0),
    enabled: !!projectId,
    refetchInterval: 10000,
  })

  return (
    <Link
      to={projectId ? `/projects/${projectId}/notifications` : '/'}
      className="relative flex items-center justify-center w-9 h-9 rounded-lg transition-all"
      style={{ color: 'var(--muted-foreground)', border: '1px solid var(--border)' }}
      onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'rgba(0,210,255,0.4)' }}
      onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)'; e.currentTarget.style.borderColor = 'var(--border)' }}
    >
      <Bell size={16} />
      {count > 0 && (
        <span
          className="absolute -top-1.5 -right-1.5 text-xs rounded-full h-4 w-4 flex items-center justify-center font-bold"
          style={{
            background: 'var(--primary)',
            color: 'var(--primary-foreground)',
            fontFamily: 'var(--font-mono)',
            fontSize: '9px',
            boxShadow: '0 0 8px rgba(0,210,255,0.6)',
          }}
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  )
}
