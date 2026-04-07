import { Outlet, Link, useParams } from 'react-router-dom'
import { NotificationBell } from './NotificationBell'

export function Layout() {
  const params = useParams<{ id?: string }>()
  const projectId = params.id

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--background)' }}>
      <nav
        className="border-b px-8 py-4 flex items-center justify-between"
        style={{ borderColor: 'var(--border)', background: 'rgba(8,11,16,0.9)', backdropFilter: 'blur(12px)', position: 'sticky', top: 0, zIndex: 50 }}
      >
        <Link
          to="/"
          className="text-lg font-bold tracking-tight"
          style={{ fontFamily: 'var(--font-display)', color: 'var(--primary)', letterSpacing: '-0.02em' }}
        >
          auto-code
          <span style={{ color: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', fontSize: '0.65em', marginLeft: '6px', fontWeight: 400 }}>v0</span>
        </Link>
        <div className="flex items-center gap-3">
          <NotificationBell projectId={projectId} />
        </div>
      </nav>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
