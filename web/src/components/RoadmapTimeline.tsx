import type { Phase } from '../lib/api'

interface Props {
  phases: Phase[]
}

const statusConfig: Record<Phase['status'], { color: string; label: string; dot: string }> = {
  pending:     { color: '#58677a', label: 'not started', dot: 'var(--secondary)' },
  in_progress: { color: '#00d2ff', label: 'in progress', dot: '#00d2ff' },
  done:        { color: '#22c55e', label: 'complete',    dot: '#22c55e' },
}

export function RoadmapTimeline({ phases }: Props) {
  if (!phases.length) {
    return (
      <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>No phases yet.</p>
    )
  }

  return (
    <div className="space-y-0">
      {phases.map((phase, index) => {
        const cfg = statusConfig[phase.status]
        const isLast = index === phases.length - 1

        return (
          <div key={phase.id} className="flex gap-4 items-start">
            {/* Timeline spine */}
            <div className="flex flex-col items-center" style={{ width: '20px' }}>
              <div
                className="w-4 h-4 rounded-full mt-1 shrink-0 transition-all"
                style={{
                  background: cfg.dot,
                  border: `2px solid ${cfg.color}`,
                  boxShadow: phase.status === 'in_progress' ? `0 0 10px ${cfg.color}80` : 'none',
                }}
              />
              {!isLast && (
                <div
                  className="w-px flex-1 mt-1"
                  style={{ background: 'var(--border)', minHeight: '32px' }}
                />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 pb-8">
              <div
                className="rounded-lg p-4 transition-all"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = `${cfg.color}40` }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-sm" style={{ color: 'var(--foreground)', fontFamily: 'var(--font-display)' }}>
                    {phase.title}
                  </h3>
                  <span
                    className="text-xs"
                    style={{ fontFamily: 'var(--font-mono)', color: cfg.color }}
                  >
                    {cfg.label}
                  </span>
                </div>
                <div className="h-1 rounded-full overflow-hidden" style={{ background: 'var(--secondary)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: phase.status === 'done' ? '100%' : phase.status === 'in_progress' ? '50%' : '0%',
                      background: cfg.color,
                      boxShadow: phase.status !== 'pending' ? `0 0 6px ${cfg.color}80` : 'none',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
