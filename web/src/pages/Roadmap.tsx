import { useParams, Link } from 'react-router-dom'
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { phasesApi, projectsApi } from '../lib/api'
import { RoadmapTimeline } from '../components/RoadmapTimeline'
import { joinProject, getSocket } from '../lib/socket'

export function Roadmap() {
  const { id: projectId } = useParams<{ id: string }>()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!projectId) return
    joinProject(projectId)
    const socket = getSocket()

    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    }

    socket.on('planning:complete', refresh)
    socket.on('coding:complete', refresh)
    socket.on('coding:started', refresh)

    return () => {
      socket.off('planning:complete', refresh)
      socket.off('coding:complete', refresh)
      socket.off('coding:started', refresh)
    }
  }, [projectId, queryClient])

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: !!projectId,
  })

  const { data: phases = [] } = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phasesApi.listByProject(projectId!),
    enabled: !!projectId,
  })

  const done = phases.filter(p => p.status === 'done').length
  const pct = phases.length ? Math.round((done / phases.length) * 100) : 0

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-1">
          <h1
            className="text-3xl font-bold"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', color: 'var(--foreground)' }}
          >
            {project?.title}
          </h1>
          <Link
            to={`/projects/${projectId}/board`}
            className="text-xs px-3 py-1.5 rounded transition-colors"
            style={{
              fontFamily: 'var(--font-mono)',
              color: 'var(--muted-foreground)',
              background: 'var(--secondary)',
              border: '1px solid var(--border)',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'rgba(0,210,255,0.4)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)'; e.currentTarget.style.borderColor = 'var(--border)' }}
          >
            ← board
          </Link>
        </div>
        <p className="text-sm mb-4" style={{ color: 'var(--muted-foreground)' }}>
          {phases.length} phases · {pct}% complete
        </p>
        {phases.length > 0 && (
          <div className="h-1 rounded-full overflow-hidden" style={{ background: 'var(--secondary)' }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${pct}%`, background: 'var(--primary)', boxShadow: '0 0 8px rgba(0,210,255,0.5)' }}
            />
          </div>
        )}
      </div>
      <RoadmapTimeline phases={phases} />
    </div>
  )
}
