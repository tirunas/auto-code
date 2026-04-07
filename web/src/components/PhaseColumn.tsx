import type { Phase } from '../lib/api'
import { useTickets } from '../hooks/useBoard'
import { TicketCard } from './TicketCard'

interface Props {
  phase: Phase
  projectId: string
  projectMeta: { title: string; tech_stack: string[] }
  onUnblock: (ticketId: string, answer: string) => void
  activeTicketId?: string | null
}

const phaseStatusColors: Record<Phase['status'], string> = {
  pending:     '#58677a',
  in_progress: '#00d2ff',
  done:        '#22c55e',
}

export function PhaseColumn({ phase, projectId, projectMeta, onUnblock, activeTicketId }: Props) {
  const { data: tickets = [], isLoading } = useTickets(phase.id)
  const color = phaseStatusColors[phase.status]

  return (
    <div className="flex-shrink-0 w-72">
      <div
        className="rounded-xl p-4 mb-3 flex items-center justify-between"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full"
            style={{ background: color, boxShadow: phase.status === 'in_progress' ? `0 0 8px ${color}` : 'none' }}
          />
          <h3
            className="font-semibold text-sm"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)' }}
          >
            {phase.title}
          </h3>
        </div>
        <span
          className="text-xs px-2 py-0.5 rounded-full"
          style={{
            fontFamily: 'var(--font-mono)',
            background: `${color}18`,
            color: color,
            border: `1px solid ${color}30`,
          }}
        >
          {tickets.length}
        </span>
      </div>

      <div className="space-y-2">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2].map(i => (
              <div key={i} className="h-16 rounded-lg animate-pulse" style={{ background: 'var(--card)' }} />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div
            className="text-xs text-center py-6 rounded-lg italic"
            style={{ color: 'var(--muted-foreground)', border: '1px dashed var(--border)' }}
          >
            no tickets
          </div>
        ) : (
          tickets.map(ticket => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              projectId={projectId}
              projectMeta={projectMeta}
              onUnblock={onUnblock}
              activeTicketId={activeTicketId}
            />
          ))
        )}
      </div>
    </div>
  )
}
