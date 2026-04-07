import { Link } from 'react-router-dom'
import { useProjects } from '../hooks/useProjects'

const statusConfig: Record<string, { label: string; color: string }> = {
  draft:     { label: 'draft',     color: '#58677a' },
  refining:  { label: 'refining',  color: '#f59e0b' },
  planning:  { label: 'planning',  color: '#a78bfa' },
  active:    { label: 'active',    color: '#00d2ff' },
  done:      { label: 'done',      color: '#22c55e' },
}

export function Home() {
  const { data: projects, isLoading } = useProjects()

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1
            className="text-4xl font-bold"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', color: 'var(--foreground)' }}
          >
            Projects
          </h1>
          <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', marginTop: '4px' }}>
            {isLoading ? '...' : `${projects?.length ?? 0} project${projects?.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <Link
          to="/new"
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all"
          style={{
            background: 'var(--primary)',
            color: 'var(--primary-foreground)',
            borderRadius: 'var(--radius)',
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.02em',
          }}
          onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 0 20px rgba(0,210,255,0.4)')}
          onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
        >
          + new project
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-20 rounded-lg animate-pulse" style={{ background: 'var(--card)' }} />
          ))}
        </div>
      ) : !projects?.length ? (
        <div
          className="text-center py-32 rounded-xl"
          style={{ border: '1px dashed var(--border)', background: 'var(--card)' }}
        >
          <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)', fontSize: '2rem', marginBottom: '12px' }}>
            {'> _'}
          </div>
          <p style={{ color: 'var(--foreground)', fontWeight: 500, marginBottom: '6px' }}>No projects yet</p>
          <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>
            Start by creating your first project
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map(project => {
            const status = statusConfig[project.status] ?? { label: project.status, color: '#58677a' }
            return (
              <div
                key={project.id}
                className="rounded-lg p-5 transition-all cursor-pointer group"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = 'rgba(0,210,255,0.3)'
                  e.currentTarget.style.background = 'var(--secondary)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'var(--border)'
                  e.currentTarget.style.background = 'var(--card)'
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span
                        className="text-base font-semibold truncate"
                        style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)' }}
                      >
                        {project.title}
                      </span>
                      <span
                        className="shrink-0 text-xs px-2 py-0.5 rounded-full"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          background: `${status.color}18`,
                          color: status.color,
                          border: `1px solid ${status.color}40`,
                        }}
                      >
                        {status.label}
                      </span>
                    </div>
                    {project.rawBrief && (
                      <p
                        className="text-sm line-clamp-1"
                        style={{ color: 'var(--muted-foreground)' }}
                      >
                        {project.rawBrief}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Link
                      to={`/projects/${project.id}/board`}
                      className="text-xs px-3 py-1 rounded transition-colors"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--muted-foreground)',
                        background: 'var(--secondary)',
                        border: '1px solid var(--border)',
                      }}
                      onClick={e => e.stopPropagation()}
                      onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'rgba(0,210,255,0.4)' }}
                      onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)'; e.currentTarget.style.borderColor = 'var(--border)' }}
                    >
                      board
                    </Link>
                    <Link
                      to={`/projects/${project.id}/roadmap`}
                      className="text-xs px-3 py-1 rounded transition-colors"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--muted-foreground)',
                        background: 'var(--secondary)',
                        border: '1px solid var(--border)',
                      }}
                      onClick={e => e.stopPropagation()}
                      onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'rgba(0,210,255,0.4)' }}
                      onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted-foreground)'; e.currentTarget.style.borderColor = 'var(--border)' }}
                    >
                      roadmap
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
