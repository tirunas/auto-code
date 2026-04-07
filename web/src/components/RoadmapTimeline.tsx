import type { Phase } from '../lib/api'

interface Props {
  phases: Phase[]
}

const statusLabel: Record<Phase['status'], string> = {
  pending: 'Not started',
  in_progress: 'In progress',
  done: 'Complete',
}

const statusBarColor: Record<Phase['status'], string> = {
  pending: 'bg-muted',
  in_progress: 'bg-primary',
  done: 'bg-green-500',
}

export function RoadmapTimeline({ phases }: Props) {
  if (!phases.length) {
    return <p className="text-muted-foreground text-sm">No phases yet.</p>
  }

  return (
    <div className="space-y-6">
      {phases.map((phase, index) => (
        <div key={phase.id} className="flex gap-4 items-start">
          <div className="flex flex-col items-center">
            <div className={`w-4 h-4 rounded-full border-2 mt-1 ${
              phase.status === 'done' ? 'bg-green-500 border-green-500' :
              phase.status === 'in_progress' ? 'bg-primary border-primary' :
              'bg-background border-muted-foreground'
            }`} />
            {index < phases.length - 1 && (
              <div className="w-0.5 h-12 bg-border mt-1" />
            )}
          </div>
          <div className="flex-1 pb-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{phase.title}</h3>
              <span className="text-xs text-muted-foreground">{statusLabel[phase.status]}</span>
            </div>
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${statusBarColor[phase.status]}`}
                style={{ width: phase.status === 'done' ? '100%' : phase.status === 'in_progress' ? '50%' : '0%' }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
