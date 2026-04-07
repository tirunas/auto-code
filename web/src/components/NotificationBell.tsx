import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { notificationsApi } from '../lib/api'
import { Button } from '@/components/ui/button'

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
    <Button variant="ghost" size="icon" asChild className="relative">
      <Link to={projectId ? `/projects/${projectId}/notifications` : '/'}>
        <Bell className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
            {count}
          </span>
        )}
      </Link>
    </Button>
  )
}
