import { useEffect, useRef, useState } from 'react'
import type { Feature, Phase } from '../lib/api'

interface Props {
  feature: Feature
  phases: Phase[]
  projectId: string
  onClick: () => void
}

const ESTIMATED_DURATION: Record<string, number> = { refining: 60, planning: 120 }

function formatTime(s: number): string {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

const statusConfig: Record<Feature['status'], { color: string; label: string; glow: boolean }> = {
  pending:  { color: '#58677a', label: 'queued',   glow: false },
  refining: { color: '#f59e0b', label: 'refining', glow: true  },
  planning: { color: '#a78bfa', label: 'planning', glow: true  },
  active:   { color: '#00d2ff', label: 'active',   glow: true  },
  done:     { color: '#22c55e', label: 'done',     glow: false },
}

export function FeatureCard({ feature, phases, projectId: _projectId, onClick }: Props) {
  const cfg = statusConfig[feature.status] ?? statusConfig.pending
  const isProcessing = feature.status === 'refining' || feature.status === 'planning'

  const [elapsed, setElapsed] = useState(() =>
    Math.floor((Date.now() - new Date(feature.createdAt).getTime()) / 1000)
  )
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => {
    if (!isProcessing) return
    timerRef.current = setInterval(() =>
      setElapsed(Math.floor((Date.now() - new Date(feature.createdAt).getTime()) / 1000)), 1000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [isProcessing, feature.createdAt])

  const estimate = ESTIMATED_DURATION[feature.status] ?? 60
  const pct = Math.min(100, Math.round((elapsed / estimate) * 100))

  // Phase/ticket progress for active features
  const featurePhases = phases.filter(p => p.featureId === feature.id)
  const phasesDone = featurePhases.filter(p => p.status === 'done').length

  let spec: { goals?: string[] } = {}
  if (feature.refinedSpec) {
    try { spec = JSON.parse(feature.refinedSpec) } catch {}
  }

  return (
    <div
      className="rounded-xl cursor-pointer transition-all group"
      style={{
        background: 'var(--card)',
        border: `1px solid ${cfg.glow ? `${cfg.color}30` : 'var(--border)'}`,
        boxShadow: cfg.glow ? `0 0 20px ${cfg.color}08` : 'none',
      }}
      onClick={onClick}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = `${cfg.color}55`
        e.currentTarget.style.boxShadow = `0 0 20px ${cfg.color}15`
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = cfg.glow ? `${cfg.color}30` : 'var(--border)'
        e.currentTarget.style.boxShadow = cfg.glow ? `0 0 20px ${cfg.color}08` : 'none'
      }}
    >
      <div className="p-4">
        {/* Title + badge */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <h3
            className="font-semibold text-sm leading-snug"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--foreground)', letterSpacing: '-0.01em' }}
          >
            {feature.name}
          </h3>
          <span
            className="shrink-0 text-xs px-2 py-0.5 rounded-full flex items-center gap-1"
            style={{
              fontFamily: 'var(--font-mono)',
              background: `${cfg.color}18`,
              color: cfg.color,
              border: `1px solid ${cfg.color}30`,
              whiteSpace: 'nowrap',
            }}
          >
            {cfg.glow && (
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: cfg.color }} />
            )}
            {cfg.label}
          </span>
        </div>

        {/* Brief / goals preview */}
        {spec.goals && spec.goals.length > 0 ? (
          <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--muted-foreground)' }}>
            {spec.goals[0]}
          </p>
        ) : feature.rawBrief ? (
          <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--muted-foreground)' }}>
            {feature.rawBrief}
          </p>
        ) : null}

        {/* Processing progress bar */}
        {isProcessing && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs animate-pulse" style={{ color: cfg.color, fontFamily: 'var(--font-mono)' }}>
                {feature.status === 'refining' ? '⟳ refining' : '⟳ planning'}
              </span>
              <span className="text-xs tabular-nums" style={{ color: cfg.color, fontFamily: 'var(--font-mono)', opacity: 0.8 }}>
                {formatTime(elapsed)}
              </span>
            </div>
            <div className="h-0.5 rounded-full overflow-hidden" style={{ background: `${cfg.color}20` }}>
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{ width: `${pct}%`, background: cfg.color, boxShadow: `0 0 4px ${cfg.color}` }}
              />
            </div>
          </div>
        )}

        {/* Active: phase progress */}
        {feature.status === 'active' && featurePhases.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 h-0.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.round((phasesDone / featurePhases.length) * 100)}%`,
                  background: '#00d2ff',
                  boxShadow: '0 0 4px #00d2ff',
                }}
              />
            </div>
            <span className="text-xs shrink-0" style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
              {phasesDone}/{featurePhases.length} phases
            </span>
          </div>
        )}

        {/* Click hint */}
        <div
          className="mt-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ color: 'var(--muted-foreground)' }}
        >
          <span className="text-xs" style={{ fontFamily: 'var(--font-mono)' }}>open board →</span>
        </div>
      </div>
    </div>
  )
}
