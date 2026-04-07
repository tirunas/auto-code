import { useState, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Ticket } from '../lib/api'
import { ticketsApi } from '../lib/api'
import { getSocket } from '../lib/socket'

const statusStyle: Record<Ticket['status'], { color: string; label: string }> = {
  pending:     { color: '#58677a', label: 'pending' },
  in_progress: { color: '#00d2ff', label: 'in progress' },
  blocked:     { color: '#ef4444', label: 'blocked' },
  done:        { color: '#22c55e', label: 'done' },
}

interface Props {
  ticket: Ticket
  projectId: string
  projectMeta: { title: string; tech_stack: string[] }
  onUnblock: (ticketId: string, answer: string) => void
  activeTicketId?: string | null
}

export function TicketCard({ ticket, projectId, projectMeta, onUnblock, activeTicketId }: Props) {
  const [answer, setAnswer] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [ticketLogs, setTicketLogs] = useState<string[]>([])
  const [logsOpen, setLogsOpen] = useState(false)
  const logEndRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const style = statusStyle[ticket.status]
  const isBlocked = ticket.status === 'blocked'
  const isRunning = activeTicketId === ticket.id || ticket.status === 'in_progress'

  useEffect(() => {
    const socket = getSocket()

    const onStarted = (data: { ticket_id: string; ticket_title: string }) => {
      if (data.ticket_id !== ticket.id) return
      setTicketLogs([`▶ started: ${data.ticket_title}`])
      setLogsOpen(true)
    }

    const onLog = (data: { ticket_id: string; log: string }) => {
      if (data.ticket_id !== ticket.id) return
      setTicketLogs(prev => [...prev, data.log])
    }

    const onComplete = (data: { ticket_id: string }) => {
      if (data.ticket_id !== ticket.id) return
      setTicketLogs(prev => [...prev, '✓ completed'])
    }

    const onError = (data: { ticket_id: string; error: string }) => {
      if (data.ticket_id !== ticket.id) return
      setTicketLogs(prev => [...prev, `✗ error: ${data.error}`])
    }

    socket.on('coding:started', onStarted)
    socket.on('coding:log', onLog)
    socket.on('coding:complete', onComplete)
    socket.on('coding:error', onError)

    return () => {
      socket.off('coding:started', onStarted)
      socket.off('coding:log', onLog)
      socket.off('coding:complete', onComplete)
      socket.off('coding:error', onError)
    }
  }, [ticket.id])

  useEffect(() => {
    if (logsOpen) logEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [ticketLogs, logsOpen])

  const executeMutation = useMutation({
    mutationFn: () => ticketsApi.execute(ticket.id, projectId, projectMeta),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets', ticket.phaseId] })
    },
  })

  return (
    <div
      className="rounded-lg transition-all"
      style={{
        background: 'var(--card)',
        border: `1px solid ${isBlocked ? 'rgba(239,68,68,0.4)' : isRunning ? 'rgba(0,210,255,0.3)' : 'var(--border)'}`,
        boxShadow: isRunning ? '0 0 14px rgba(0,210,255,0.06)' : isBlocked ? '0 0 12px rgba(239,68,68,0.08)' : 'none',
      }}
    >
      {/* Header row */}
      <div
        className="flex items-start justify-between gap-2 p-3 cursor-pointer select-none"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex items-start gap-2 min-w-0">
          <span
            className="mt-0.5 shrink-0 text-xs transition-transform"
            style={{ color: 'var(--muted-foreground)', transform: expanded ? 'rotate(90deg)' : 'none' }}
          >
            ›
          </span>
          <p className="text-sm font-medium leading-snug" style={{ color: 'var(--foreground)' }}>
            {ticket.title}
          </p>
        </div>
        <span
          className="shrink-0 text-xs px-1.5 py-0.5 rounded-full"
          style={{
            fontFamily: 'var(--font-mono)',
            background: `${style.color}18`,
            color: style.color,
            border: `1px solid ${style.color}30`,
            whiteSpace: 'nowrap',
          }}
        >
          {style.label}
        </span>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="px-3 pb-3 space-y-3 border-t" style={{ borderColor: 'var(--border)' }}>
          {ticket.description && (
            <div className="pt-3">
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                description
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--foreground)' }}>
                {ticket.description}
              </p>
            </div>
          )}

          {ticket.acceptanceCriteria && (
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
                acceptance criteria
              </p>
              <p className="text-xs leading-relaxed whitespace-pre-line" style={{ color: 'var(--foreground)' }}>
                {ticket.acceptanceCriteria}
              </p>
            </div>
          )}

          {/* Execute button — only for pending tickets */}
          {ticket.status === 'pending' && (
            <button
              onClick={e => { e.stopPropagation(); executeMutation.mutate() }}
              disabled={executeMutation.isPending}
              className="w-full py-1.5 text-xs font-medium rounded-md transition-all disabled:opacity-50"
              style={{
                fontFamily: 'var(--font-mono)',
                background: 'rgba(0,210,255,0.08)',
                color: '#00d2ff',
                border: '1px solid rgba(0,210,255,0.3)',
              }}
              onMouseEnter={e => { if (!executeMutation.isPending) e.currentTarget.style.boxShadow = '0 0 12px rgba(0,210,255,0.2)' }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
            >
              {executeMutation.isPending ? '⟳ starting...' : '▶ execute ticket'}
            </button>
          )}

          {ticket.status === 'done' && (
            <p className="text-xs" style={{ color: '#22c55e', fontFamily: 'var(--font-mono)' }}>
              ✓ completed
            </p>
          )}
        </div>
      )}

      {/* Blocked input */}
      {isBlocked && ticket.blockedReason && (
        <div className="px-3 pb-3 space-y-2 border-t" style={{ borderColor: 'rgba(239,68,68,0.2)' }}>
          <p className="text-xs font-medium pt-3" style={{ color: '#ef4444', fontFamily: 'var(--font-mono)' }}>
            ! needs your input
          </p>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--muted-foreground)' }}>
            {ticket.blockedReason}
          </p>
          <div className="flex gap-2 pt-1">
            <input
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              placeholder="Your answer..."
              className="flex-1 px-3 py-1.5 text-xs rounded-md outline-none transition-all"
              style={{
                background: 'var(--secondary)',
                border: '1px solid var(--border)',
                color: 'var(--foreground)',
                fontFamily: 'var(--font-sans)',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'rgba(239,68,68,0.5)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
              onKeyDown={e => e.key === 'Enter' && answer.trim() && onUnblock(ticket.id, answer)}
            />
            <button
              disabled={!answer.trim()}
              onClick={() => onUnblock(ticket.id, answer)}
              className="px-3 py-1.5 text-xs font-medium rounded-md transition-all disabled:opacity-40"
              style={{ background: '#ef4444', color: '#fff', fontFamily: 'var(--font-mono)' }}
            >
              answer
            </button>
          </div>
        </div>
      )}

      {/* Running indicator with log toggle */}
      {(isRunning || ticketLogs.length > 0) && (
        <div className="border-t" style={{ borderColor: 'rgba(0,210,255,0.12)' }}>
          <div
            className="px-3 py-2 flex items-center gap-2 cursor-pointer select-none"
            onClick={() => setLogsOpen(o => !o)}
          >
            {isRunning && (
              <span
                className="w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
                style={{ background: '#00d2ff', boxShadow: '0 0 6px #00d2ff' }}
              />
            )}
            <span className="text-xs flex-1" style={{ color: '#00d2ff', fontFamily: 'var(--font-mono)' }}>
              {isRunning ? 'coding...' : `output (${ticketLogs.length} lines)`}
            </span>
            <span className="text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)' }}>
              {logsOpen ? '▲' : '▼'}
            </span>
          </div>
          {logsOpen && ticketLogs.length > 0 && (
            <div
              className="mx-3 mb-3 rounded-lg p-3 space-y-0.5 overflow-y-auto"
              style={{ background: '#060a0e', border: '1px solid rgba(0,210,255,0.1)', maxHeight: '180px' }}
            >
              {ticketLogs.map((line, i) => (
                <p
                  key={i}
                  className="text-xs leading-relaxed"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: line.startsWith('✓') ? '#22c55e'
                         : line.startsWith('✗') ? '#ef4444'
                         : line.startsWith('▶') ? '#00d2ff'
                         : 'rgba(212,221,232,0.65)',
                    wordBreak: 'break-word',
                  }}
                >
                  {line}
                </p>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
