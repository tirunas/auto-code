import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { TicketCard } from '../components/TicketCard'
import type { Ticket } from '../lib/api'

const baseTicket: Ticket = {
  id: 't1',
  phaseId: 'p1',
  title: 'Setup repo',
  description: 'Initialize the monorepo',
  acceptanceCriteria: 'docker compose up works',
  status: 'pending',
  blockedReason: null,
  createdAt: new Date().toISOString(),
}

it('renders ticket title and status', () => {
  render(<TicketCard ticket={baseTicket} onUnblock={vi.fn()} />)
  expect(screen.getByText('Setup repo')).toBeInTheDocument()
  expect(screen.getByText('pending')).toBeInTheDocument()
})

it('shows blocked reason and answer input when blocked', () => {
  render(
    <TicketCard
      ticket={{ ...baseTicket, status: 'blocked', blockedReason: 'What DB to use?' }}
      onUnblock={vi.fn()}
    />
  )
  expect(screen.getByText(/what db to use/i)).toBeInTheDocument()
  expect(screen.getByPlaceholderText(/your answer/i)).toBeInTheDocument()
})

it('calls onUnblock with answer when submitted', () => {
  const onUnblock = vi.fn()
  render(
    <TicketCard
      ticket={{ ...baseTicket, status: 'blocked', blockedReason: 'Question?' }}
      onUnblock={onUnblock}
    />
  )
  fireEvent.change(screen.getByPlaceholderText(/your answer/i), { target: { value: 'SQLite' } })
  fireEvent.click(screen.getByRole('button', { name: /answer/i }))
  expect(onUnblock).toHaveBeenCalledWith('t1', 'SQLite')
})
