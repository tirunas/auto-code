import { useParams } from 'react-router-dom'
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useBoard } from '../hooks/useBoard'
import { PhaseColumn } from '../components/PhaseColumn'
import { projectsApi } from '../lib/api'
import { joinProject, getSocket } from '../lib/socket'

export function ProjectBoard() {
  const { id: projectId } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: !!projectId,
  })
  const { phases, unblockMutation } = useBoard(projectId!)

  useEffect(() => {
    if (!projectId) return
    joinProject(projectId)
    const socket = getSocket()

    socket.on('planning:complete', () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    })

    return () => { socket.off('planning:complete') }
  }, [projectId, queryClient])

  if (!projectId) return null

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{project?.title ?? 'Project Board'}</h1>
        {project?.status === 'planning' && (
          <p className="text-sm text-muted-foreground mt-1 animate-pulse">
            Agent is generating your plan...
          </p>
        )}
      </div>

      {phases.data?.length === 0 && project?.status !== 'planning' ? (
        <div className="text-center py-24 text-muted-foreground">
          <p>No phases yet. Complete the refinement to generate a plan.</p>
        </div>
      ) : (
        <div className="flex gap-6 overflow-x-auto pb-6">
          {phases.data?.map(phase => (
            <PhaseColumn
              key={phase.id}
              phase={phase}
              onUnblock={(ticketId, answer) =>
                unblockMutation.mutate({ ticketId, answer })
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
