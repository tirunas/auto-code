import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { RefinementChat } from '../components/RefinementChat'

vi.mock('../lib/socket', () => ({
  getSocket: vi.fn(() => ({ on: vi.fn(), off: vi.fn(), emit: vi.fn(), connected: false, connect: vi.fn() })),
  joinProject: vi.fn(),
  disconnectSocket: vi.fn(),
}))

it('renders brief input and submit button', () => {
  render(
    <RefinementChat
      projectId="proj-1"
      onComplete={vi.fn()}
    />
  )
  expect(screen.getByPlaceholderText(/describe your project/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /submit/i })).toBeInTheDocument()
})

it('shows agent question when received via callback', async () => {
  const { rerender } = render(
    <RefinementChat
      projectId="proj-1"
      onComplete={vi.fn()}
    />
  )
  // Simulate receiving a question
  rerender(
    <RefinementChat
      projectId="proj-1"
      onComplete={vi.fn()}
      simulatedQuestion="What tech stack do you prefer?"
    />
  )
  expect(await screen.findByText(/what tech stack do you prefer/i)).toBeInTheDocument()
})
