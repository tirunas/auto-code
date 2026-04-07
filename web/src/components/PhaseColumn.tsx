import type { Phase } from '../lib/api'
import { useTickets } from '../hooks/useBoard'
import { TicketCard } from './TicketCard'
import { Badge } from '@/components/ui/badge'

interface Props {
  phase: Phase
  onUnblock: (ticketId: string, answer: string) => void
}

export function PhaseColumn({ phase, onUnblock }: Props) {
  const { data: tickets = [], isLoading } = useTickets(phase.id)

  return (
    <div className="flex-shrink-0 w-72">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">{phase.title}</h3>
        <Badge variant="outline" className="text-xs">{tickets.length}</Badge>
      </div>
      <div className="space-y-2">
        {isLoading ? (
          <div className="text-xs text-muted-foreground">Loading...</div>
        ) : tickets.length === 0 ? (
          <div className="text-xs text-muted-foreground italic">No tickets</div>
        ) : (
          tickets.map(ticket => (
            <TicketCard key={ticket.id} ticket={ticket} onUnblock={onUnblock} />
          ))
        )}
      </div>
    </div>
  )
}
