import { useParams, Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useBoard } from '../hooks/useBoard'
import { FeatureDrawer } from '../components/FeatureDrawer'
import { projectsApi, featuresApi } from '../lib/api'
import type { Feature } from '../lib/api'
import { joinProject, getSocket } from '../lib/socket'
import { AddFeatureModal } from '../components/AddFeatureModal'

interface LogLine {
  ticketTitle: string
  text: string
  ts: number
}

const statusConfig: Record<Feature['status'], { color: string; label: string; glow: boolean }> = {
  pending:  { color: '#58677a', label: 'queued',   glow: false },
  refining: { color: '#f59e0b', label: 'refining', glow: true  },
  planning: { color: '#a78bfa', label: 'planning', glow: true  },
  active:   { color: '#00d2ff', label: 'active',   glow: true  },
  done:     { color: '#22c55e', label: 'done',     glow: false },
}

export function ProjectBoard() {
  const { id: projectId } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: !!projectId,
  })
  const { phases, unblockMutation } = useBoard(projectId!)

  const [activeTicketId, setActiveTicketId] = useState<string | null>(null)
  const [logLines, setLogLines] = useState<LogLine[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const [showAddFeature, setShowAddFeature] = useState(false)
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null)
  const logEndRef = useRef<HTMLDivElement>(null)

  const { data: features } = useQuery({
    queryKey: ['features', projectId],
    queryFn: () => featuresApi.listByProject(projectId!),
    enabled: !!projectId,
    refetchInterval: 5000,
  })

  const startMutation = useMutation({
    mutationFn: (id: string) => featuresApi.start(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['features', projectId] }),
  })

  const stopMutation = useMutation({
    mutationFn: (id: string) => featuresApi.stop(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['features', projectId] }),
  })

  useEffect(() => {
    if (!projectId) return
    joinProject(projectId)
    const socket = getSocket()

    socket.on('planning:complete', () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['features', projectId] })
    })

    socket.on('coding:started', (data: { ticket_id: string; ticket_title: string; workspace?: string }) => {
      setActiveTicketId(data.ticket_id)
      setLogOpen(true)
      setLogLines(prev => [
        ...prev,
        { ticketTitle: data.ticket_title, text: `▶ started: ${data.ticket_title}`, ts: Date.now() },
        ...(data.workspace ? [{ ticketTitle: '', text: `📁 ${data.workspace}`, ts: Date.now() }] : []),
      ])
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['features', projectId] })
    })

    socket.on('coding:log', (data: { ticket_id: string; log: string; ticket_title?: string }) => {
      setLogLines(prev => [...prev, { ticketTitle: data.ticket_title ?? data.ticket_id, text: data.log, ts: Date.now() }])
    })

    socket.on('coding:complete', (data: { ticket_id: string; ticket_title?: string; workspace?: string }) => {
      setActiveTicketId(null)
      setLogLines(prev => [
        ...prev,
        { ticketTitle: data.ticket_title ?? '', text: `✓ completed`, ts: Date.now() },
        ...(data.workspace ? [{ ticketTitle: '', text: `files written to: ${data.workspace}`, ts: Date.now() }] : []),
      ])
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['features', projectId] })
      queryClient.invalidateQueries({ queryKey: ['tickets'] })
    })

    socket.on('coding:error', (data: { ticket_id: string; error: string }) => {
      setActiveTicketId(null)
      setLogLines(prev => [...prev, { ticketTitle: '', text: `✗ error: ${data.error}`, ts: Date.now() }])
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['features', projectId] })
    })

    return () => {
      socket.off('planning:complete')
      socket.off('coding:started')
      socket.off('coding:log')
      socket.off('coding:complete')
      socket.off('coding:error')
    }
  }, [projectId, queryClient])

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logLines])

  if (!projectId) return null

  const projStatusCfg: Record<string, { color: string; label: string }> = {
    draft:    { color: '#58677a', label: 'draft' },
    refining: { color: '#f59e0b', label: 'refining' },
    planning: { color: '#a78bfa', label: 'planning' },
    active:   { color: '#00d2ff', label: 'active' },
    done:     { color: '#22c55e', label: 'done' },
  }
  const projStatus = project?.status ? (projStatusCfg[project.status] ?? { color: '#58677a', label: project.status }) : null

  let techStack: string[] = []
  if (project?.refinedSpec) {
    try { techStack = JSON.parse(project.refinedSpec).tech_stack ?? [] } catch {}
  }

  const projectMeta = { title: project?.title ?? '', tech_stack: techStack }

  return (
    <div className="p-8 pb-0 flex flex-col h-full" style={{ minHeight: 0 }}>
      {/* Header */}
      <div className="mb-6 flex items-start justify-between shrink-0">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1
              className="text-3xl font-bold"
              style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', color: 'var(--foreground)' }}
            >
              {project?.title ?? 'Board'}
            </h1>
            {projStatus && (
              <span
                className="text-xs px-2.5 py-1 rounded-full"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: `${projStatus.color}18`,
                  color: projStatus.color,
                  border: `1px solid ${projStatus.color}40`,
                }}
              >
                {projStatus.label}
              </span>
            )}
          </div>
          {activeTicketId && (
            <p className="text-sm animate-pulse flex items-center gap-2" style={{ color: '#00d2ff' }}>
              <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: '#00d2ff', boxShadow: '0 0 6px #00d2ff' }} />
              agent is coding...
            </p>
          )}
        </div>
        <div className="flex gap-2 items-center">
          {logLines.length > 0 && (
            <button
              onClick={() => setLogOpen(o => !o)}
              className="text-xs px-3 py-1.5 rounded transition-colors"
              style={{
                fontFamily: 'var(--font-mono)',
                color: logOpen ? '#00d2ff' : 'var(--muted-foreground)',
                background: 'var(--secondary)',
                border: `1px solid ${logOpen ? 'rgba(0,210,255,0.4)' : 'var(--border)'}`,
              }}
            >
              {logOpen ? 'hide log' : `log (${logLines.length})`}
            </button>
          )}
          <Link
            to={`/projects/${projectId}/roadmap`}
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
            roadmap →
          </Link>
        </div>
      </div>

      {/* Main content */}
      <div className="flex gap-5 min-h-0 flex-1 overflow-hidden pb-8">
        {/* Feature list */}
        <div className="flex flex-col flex-1 min-w-0 overflow-y-auto">
          <div className="space-y-2">
            {(features ?? []).map(feature => {
              const cfg = statusConfig[feature.status] ?? statusConfig.pending
              const canStart = feature.status === 'pending'
              const canStop  = feature.status === 'active'
              const isStarting = startMutation.isPending && startMutation.variables === feature.id
              const isStopping = stopMutation.isPending && stopMutation.variables === feature.id

              return (
                <div
                  key={feature.id}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer group transition-all"
                  style={{
                    background: 'var(--card)',
                    border: `1px solid ${cfg.glow ? `${cfg.color}25` : 'var(--border)'}`,
                  }}
                  onClick={() => setSelectedFeatureId(feature.id)}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = `${cfg.color}50` }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = cfg.glow ? `${cfg.color}25` : 'var(--border)' }}
                >
                  {/* Status dot */}
                  <span
                    className={`shrink-0 w-2 h-2 rounded-full ${cfg.glow ? 'animate-pulse' : ''}`}
                    style={{ background: cfg.color, boxShadow: cfg.glow ? `0 0 6px ${cfg.color}` : 'none' }}
                  />

                  {/* Name */}
                  <span
                    className="flex-1 text-sm font-medium truncate"
                    style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)', letterSpacing: '-0.01em' }}
                  >
                    {feature.name}
                  </span>

                  {/* Status badge */}
                  <span
                    className="shrink-0 text-xs px-2 py-0.5 rounded-full"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      background: `${cfg.color}18`,
                      color: cfg.color,
                      border: `1px solid ${cfg.color}30`,
                    }}
                  >
                    {cfg.label}
                  </span>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                    {canStart && (
                      <button
                        onClick={() => startMutation.mutate(feature.id)}
                        disabled={isStarting}
                        className="text-xs px-3 py-1 rounded-lg transition-all"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: isStarting ? 'var(--muted-foreground)' : '#22c55e',
                          background: isStarting ? 'var(--secondary)' : 'rgba(34,197,94,0.1)',
                          border: `1px solid ${isStarting ? 'var(--border)' : 'rgba(34,197,94,0.35)'}`,
                        }}
                      >
                        {isStarting ? '...' : '▶ start'}
                      </button>
                    )}
                    {canStop && (
                      <button
                        onClick={() => stopMutation.mutate(feature.id)}
                        disabled={isStopping}
                        className="text-xs px-3 py-1 rounded-lg transition-all"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: isStopping ? 'var(--muted-foreground)' : '#ef4444',
                          background: isStopping ? 'var(--secondary)' : 'rgba(239,68,68,0.1)',
                          border: `1px solid ${isStopping ? 'var(--border)' : 'rgba(239,68,68,0.35)'}`,
                        }}
                      >
                        {isStopping ? '...' : '■ stop'}
                      </button>
                    )}
                    <span
                      className="text-xs opacity-0 group-hover:opacity-60 transition-opacity"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}
                    >
                      open →
                    </span>
                  </div>
                </div>
              )
            })}

            {/* Add feature button */}
            <button
              onClick={() => setShowAddFeature(true)}
              className="w-full py-3 text-xs rounded-xl transition-all"
              style={{
                fontFamily: 'var(--font-mono)',
                color: 'var(--muted-foreground)',
                border: '1px dashed var(--border)',
              }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'rgba(0,210,255,0.4)' }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)'; e.currentTarget.style.borderColor = 'var(--border)' }}
            >
              + add feature
            </button>
          </div>
        </div>

        {/* Live log panel */}
        {logOpen && logLines.length > 0 && (
          <div
            className="flex-shrink-0 w-96 rounded-xl flex flex-col overflow-hidden"
            style={{
              background: '#060a0e',
              border: '1px solid rgba(0,210,255,0.15)',
              boxShadow: '0 0 30px rgba(0,210,255,0.04)',
            }}
          >
            <div
              className="flex items-center justify-between px-4 py-3 shrink-0"
              style={{ borderBottom: '1px solid rgba(0,210,255,0.1)' }}
            >
              <div className="flex items-center gap-2">
                {activeTicketId && (
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: '#00d2ff', boxShadow: '0 0 6px #00d2ff' }} />
                )}
                <span className="text-xs font-medium" style={{ color: '#00d2ff', fontFamily: 'var(--font-mono)' }}>agent log</span>
              </div>
              <button onClick={() => setLogLines([])} className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                clear
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-1" style={{ maxHeight: '60vh' }}>
              {logLines.map((line, i) => (
                <p
                  key={i}
                  className="text-xs leading-relaxed"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: line.text.startsWith('✓') ? '#22c55e' : line.text.startsWith('✗') ? '#ef4444' : line.text.startsWith('▶') ? '#00d2ff' : 'rgba(212,221,232,0.7)',
                    wordBreak: 'break-word',
                  }}
                >
                  {line.text}
                </p>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        )}
      </div>

      {showAddFeature && (
        <AddFeatureModal
          projectId={projectId}
          onClose={() => setShowAddFeature(false)}
        />
      )}

      {selectedFeatureId && (() => {
        const feature = (features ?? []).find(f => f.id === selectedFeatureId)
        if (!feature) return null
        return (
          <FeatureDrawer
            feature={feature}
            phases={phases.data ?? []}
            projectId={projectId}
            projectMeta={projectMeta}
            activeTicketId={activeTicketId}
            onUnblock={(ticketId, answer) => unblockMutation.mutate({ ticketId, answer })}
            onClose={() => setSelectedFeatureId(null)}
          />
        )
      })()}
    </div>
  )
}
