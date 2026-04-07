import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { phasesApi, projectsApi } from '../lib/api'
import { RoadmapTimeline } from '../components/RoadmapTimeline'

export function Roadmap() {
  const { id: projectId } = useParams<{ id: string }>()

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: !!projectId,
  })

  const { data: phases = [] } = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phasesApi.listByProject(projectId!),
    enabled: !!projectId,
  })

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{project?.title} — Roadmap</h1>
      <p className="text-muted-foreground text-sm mb-8">{phases.length} phases</p>
      <RoadmapTimeline phases={phases} />
    </div>
  )
}
