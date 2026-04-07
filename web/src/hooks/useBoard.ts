import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { phasesApi, ticketsApi } from '../lib/api'

export function useBoard(projectId: string) {
  const phases = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phasesApi.listByProject(projectId),
    enabled: !!projectId,
  })

  const queryClient = useQueryClient()
  const unblockMutation = useMutation({
    mutationFn: ({ ticketId, answer }: { ticketId: string; answer: string }) =>
      ticketsApi.unblock(ticketId, answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
  })

  return { phases, unblockMutation }
}

export function useTickets(phaseId: string) {
  return useQuery({
    queryKey: ['tickets', phaseId],
    queryFn: () => ticketsApi.listByPhase(phaseId),
    enabled: !!phaseId,
  })
}
