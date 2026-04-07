import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Feature, Phase, Ticket } from '../lib/api'
import { ticketsApi } from '../lib/api'
import { getSocket } from '../lib/socket'
import { TicketCard } from './TicketCard'

interface Props {
  feature: Feature
  phases: Phase[]
  projectId: string
  projectMeta: { title: string; tech_stack: string[] }
  activeTicketId: string | null
  onUnblock: (ticketId: string, answer: string) => void
  onClose: () => void
}

const ESTIMATED_DURATION: Record<string, number> = { refining: 60, planning: 120 }

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

const featureStatusConfig: Record<Feature['status'], { color: string; label: string; glow: boolean }> = {
  pending:  { color: '#58677a', label: 'queued',   glow: false },
  refining: { color: '#f59e0b', label: 'refining', glow: true  },
  planning: { color: '#a78bfa', label: 'planning', glow: true  },
  active:   { color: '#00d2ff', label: 'active',   glow: true  },
  done:     { color: '#22c55e', label: 'done',     glow: false },
}

/** Loads all tickets for a feature's phases and groups them by status */
function useFeatureTickets(phases: Phase[]) {
  const results = useQuery({
    queryKey: ['feature-tickets', phases.map(p => p.id).join(',')],
    queryFn: async () => {
      const all: Array<{ phase: Phase; tickets: Ticket[] }> = []
      for (const phase of phases) {
        const tickets = await ticketsApi.listByPhase(phase.id)
        all.push({ phase, tickets })
      }
      return all
    },
    enabled: phases.length > 0,
    refetchInterval: 6000,
  })
  return results
}

export function FeatureDrawer({ feature, phases, projectId, projectMeta, activeTicketId, onUnblock, onClose }: Props) {
  const queryClient = useQueryClient()
  const featurePhases = phases.filter(p => p.featureId === feature.id).sort((a, b) => a.order - b.order)
  const { data: phaseTickets = [] } = useFeatureTickets(featurePhases)
  const isProcessing = feature.status === 'refining' || feature.status === 'planning'
  const cfg = featureStatusConfig[feature.status] ?? featureStatusConfig.pending

  // Elapsed timer
  const [elapsed, setElapsed] = useState(() =>
    Math.floor((Date.now() - new Date(feature.createdAt).getTime()) / 1000)
  )
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => {
    if (!isProcessing) return
    timerRef.current = setInterval(() =>
      setElapsed(Math.floor((Date.now() - new Date(feature.createdAt).getTime()) / 1000)), 1000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [isProcessing, feature.createdAt])

  // Invalidate tickets on socket events
  useEffect(() => {
    const socket = getSocket()
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['feature-tickets'] })
    }
    socket.on('coding:complete', refresh)
    socket.on('coding:started', refresh)
    socket.on('planning:complete', refresh)
    return () => {
      socket.off('coding:complete', refresh)
      socket.off('coding:started', refresh)
      socket.off('planning:complete', refresh)
    }
  }, [queryClient])

  // Flatten all tickets with their phase info
  const allTickets: Array<{ ticket: Ticket; phase: Phase }> = phaseTickets.flatMap(
    ({ phase, tickets }) => tickets.map(ticket => ({ ticket, phase }))
  )

  const estimate = ESTIMATED_DURATION[feature.status] ?? 60
  const pct = Math.min(100, Math.round((elapsed / estimate) * 100))

  let spec: { title?: string; goals?: string[]; tech_stack?: string[]; constraints?: string[]; success_criteria?: string[] } = {}
  if (feature.refinedSpec) {
    try { spec = JSON.parse(feature.refinedSpec) } catch {}
  }

  const ticketColumns = [
    {
      key: 'queued',
      label: 'Queued',
      color: '#58677a',
      statuses: ['pending'] as Ticket['status'][],
    },
    {
      key: 'in_progress',
      label: 'In Progress',
      color: '#00d2ff',
      statuses: ['in_progress', 'blocked'] as Ticket['status'][],
    },
    {
      key: 'done',
      label: 'Done',
      color: '#22c55e',
      statuses: ['done'] as Ticket['status'][],
    },
  ]

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)' }}
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        className="fixed right-0 top-0 bottom-0 z-50 flex flex-col"
        style={{
          width: 'min(90vw, 1100px)',
          background: 'var(--background)',
          borderLeft: `1px solid ${cfg.glow ? `${cfg.color}30` : 'var(--border)'}`,
          boxShadow: `-20px 0 60px rgba(0,0,0,0.5)${cfg.glow ? `, -4px 0 30px ${cfg.color}10` : ''}`,
        }}
      >
        {/* Drawer header */}
        <div
          className="shrink-0 px-6 py-5 flex items-start justify-between gap-4"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-1">
              <h2
                className="text-xl font-bold truncate"
                style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em', color: 'var(--foreground)' }}
              >
                {feature.name}
              </h2>
              <span
                className="shrink-0 text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: `${cfg.color}18`,
                  color: cfg.color,
                  border: `1px solid ${cfg.color}30`,
                }}
              >
                {cfg.glow && (
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: cfg.color }} />
                )}
                {cfg.label}
              </span>
            </div>

            {/* Tech stack */}
            {spec.tech_stack && spec.tech_stack.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {spec.tech_stack.map(t => (
                  <span
                    key={t}
                    className="text-xs px-1.5 py-0.5 rounded"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      background: 'rgba(0,210,255,0.06)',
                      color: 'rgba(0,210,255,0.7)',
                      border: '1px solid rgba(0,210,255,0.15)',
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}

            {/* Processing progress */}
            {isProcessing && (
              <div className="mt-3 space-y-1.5 max-w-md">
                <div className="flex items-center justify-between">
                  <span className="text-xs animate-pulse" style={{ color: cfg.color, fontFamily: 'var(--font-mono)' }}>
                    {feature.status === 'refining' ? '⟳ refining requirements' : '⟳ generating implementation plan'}
                  </span>
                  <span className="text-xs tabular-nums" style={{ color: cfg.color, fontFamily: 'var(--font-mono)', opacity: 0.8 }}>
                    {formatTime(elapsed)}
                  </span>
                </div>
                <div className="h-1 rounded-full overflow-hidden" style={{ background: `${cfg.color}20` }}>
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{ width: `${pct}%`, background: cfg.color, boxShadow: `0 0 6px ${cfg.color}` }}
                  />
                </div>
                {pct < 100 && (
                  <p className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', opacity: 0.5 }}>
                    ~{formatTime(Math.max(0, estimate - elapsed))} remaining
                  </p>
                )}
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
            style={{ color: 'var(--muted-foreground)', background: 'var(--secondary)', border: '1px solid var(--border)' }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--foreground)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)' }}
          >
            ✕
          </button>
        </div>

        {/* Ticket kanban */}
        <div className="flex-1 min-h-0 overflow-hidden p-6">
          {allTickets.length === 0 && !isProcessing ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center space-y-2">
                <p className="text-sm" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                  {feature.status === 'pending' ? 'waiting to start...' : 'no tickets yet'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex gap-4 h-full overflow-x-auto">
              {ticketColumns.map(col => {
                const colTickets = allTickets.filter(({ ticket }) => col.statuses.includes(ticket.status))
                return (
                  <div key={col.key} className="flex flex-col shrink-0" style={{ width: '320px', minWidth: '280px' }}>
                    {/* Column header */}
                    <div className="flex items-center gap-2 mb-3 px-1">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          background: col.color,
                          boxShadow: col.key === 'in_progress' ? `0 0 6px ${col.color}` : 'none',
                        }}
                      />
                      <span
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ fontFamily: 'var(--font-mono)', color: col.color }}
                      >
                        {col.label}
                      </span>
                      <span
                        className="text-xs px-1.5 rounded-full ml-auto"
                        style={{ background: `${col.color}18`, color: col.color, fontFamily: 'var(--font-mono)' }}
                      >
                        {colTickets.length}
                      </span>
                    </div>

                    {/* Tickets */}
                    <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                      {colTickets.length === 0 ? (
                        <div
                          className="rounded-xl py-8 text-center"
                          style={{ border: '1px dashed var(--border)' }}
                        >
                          <p className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                            empty
                          </p>
                        </div>
                      ) : (
                        colTickets.map(({ ticket, phase }) => (
                          <div key={ticket.id}>
                            <TicketCard
                              ticket={ticket}
                              projectId={projectId}
                              projectMeta={projectMeta}
                              onUnblock={onUnblock}
                              activeTicketId={activeTicketId}
                            />
                            <p
                              className="text-xs mt-1 px-2"
                              style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', opacity: 0.4 }}
                            >
                              {phase.title}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Goals / spec footer */}
        {spec.goals && spec.goals.length > 0 && (
          <div
            className="shrink-0 px-6 py-4"
            style={{ borderTop: '1px solid var(--border)', background: 'var(--card)' }}
          >
            <p className="text-xs font-medium mb-2" style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
              goals
            </p>
            <ul className="flex flex-wrap gap-x-6 gap-y-1">
              {spec.goals.map((g, i) => (
                <li key={i} className="text-xs flex gap-1.5" style={{ color: 'var(--foreground)' }}>
                  <span style={{ color: cfg.color, opacity: 0.6 }}>→</span>
                  {g}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  )
}
