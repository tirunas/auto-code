import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { NewProject } from './pages/NewProject'
import { ProjectBoard } from './pages/ProjectBoard'
import { Roadmap } from './pages/Roadmap'
import { Notifications } from './pages/Notifications'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/new" element={<NewProject />} />
            <Route path="/projects/:id/board" element={<ProjectBoard />} />
            <Route path="/projects/:id/roadmap" element={<Roadmap />} />
            <Route path="/projects/:id/notifications" element={<Notifications />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
