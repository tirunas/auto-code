import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from '../lib/api'

export function useNotifications(projectId: string) {
  const queryClient = useQueryClient()

  const notifications = useQuery({
    queryKey: ['notifications', projectId],
    queryFn: () => notificationsApi.list(projectId),
    enabled: !!projectId,
    refetchInterval: 15000,
  })

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', projectId] })
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread', projectId] })
    },
  })

  const markAllRead = useMutation({
    mutationFn: () => notificationsApi.markAllRead(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', projectId] })
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread', projectId] })
    },
  })

  return { notifications, markRead, markAllRead }
}
