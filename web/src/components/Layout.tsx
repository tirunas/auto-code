import { Outlet, Link, useParams } from 'react-router-dom'
import { NotificationBell } from './NotificationBell'

export function Layout() {
  const params = useParams<{ id?: string }>()
  const projectId = params.id

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b px-8 py-4 flex items-center justify-between">
        <Link to="/" className="font-bold text-xl">auto-code</Link>
        <div className="flex items-center gap-2">
          <NotificationBell projectId={projectId} />
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
