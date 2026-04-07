import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { Ticket } from '../lib/api'

const statusColors: Record<Ticket['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary',
  in_progress: 'default',
  blocked: 'destructive',
  done: 'outline',
}

interface Props {
  ticket: Ticket
  onUnblock: (ticketId: string, answer: string) => void
}

export function TicketCard({ ticket, onUnblock }: Props) {
  const [answer, setAnswer] = useState('')

  return (
    <Card className={ticket.status === 'blocked' ? 'border-destructive' : ''}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-medium">{ticket.title}</CardTitle>
          <Badge variant={statusColors[ticket.status]} className="shrink-0 text-xs">
            {ticket.status}
          </Badge>
        </div>
      </CardHeader>
      {ticket.status === 'blocked' && ticket.blockedReason && (
        <CardContent className="space-y-2">
          <p className="text-xs text-destructive font-medium">Agent needs your input:</p>
          <p className="text-sm">{ticket.blockedReason}</p>
          <div className="flex gap-2">
            <Input
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              placeholder="Your answer..."
              className="text-sm"
              onKeyDown={e => e.key === 'Enter' && answer.trim() && onUnblock(ticket.id, answer)}
            />
            <Button
              size="sm"
              disabled={!answer.trim()}
              onClick={() => onUnblock(ticket.id, answer)}
            >
              Answer
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  )
}
