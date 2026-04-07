import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { Home } from '../pages/Home'
import * as api from '../lib/api'

vi.mock('../lib/api', () => ({
  projectsApi: {
    list: vi.fn(),
  },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

it('shows empty state when no projects', async () => {
  vi.mocked(api.projectsApi.list).mockResolvedValue([])
  render(<Home />, { wrapper })
  expect(await screen.findByText(/no projects yet/i)).toBeInTheDocument()
})

it('shows project list when projects exist', async () => {
  vi.mocked(api.projectsApi.list).mockResolvedValue([
    { id: '1', title: 'My App', rawBrief: 'brief', refinedSpec: null, status: 'draft', createdAt: new Date().toISOString() },
  ])
  render(<Home />, { wrapper })
  expect(await screen.findByText('My App')).toBeInTheDocument()
})
