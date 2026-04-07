import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RefinementChat } from '../components/RefinementChat'
import { projectsApi } from '../lib/api'

export function NewProject() {
  const [title, setTitle] = useState('')
  const [projectId, setProjectId] = useState<string | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: (data: { title: string; rawBrief: string }) => projectsApi.create(data),
    onSuccess: project => {
      setProjectId(project.id)
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  function handleRefinementComplete() {
    if (projectId) navigate(`/projects/${projectId}/board`)
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">New Project</h1>

      {!projectId ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">Project Name</Label>
            <Input
              id="title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="My Awesome App"
            />
          </div>

          <div className="space-y-2">
            <Label>Project Brief</Label>
            <p className="text-sm text-muted-foreground">
              Describe your idea — the agent will ask clarifying questions to refine it.
            </p>
            <RefinementChat
              projectId="pending"
              onComplete={() => {}}
              onBriefSubmit={brief => {
                if (!title.trim()) return
                createMutation.mutate({ title, rawBrief: brief })
              }}
            />
          </div>
        </div>
      ) : (
        <RefinementChat
          projectId={projectId}
          onComplete={handleRefinementComplete}
        />
      )}
    </div>
  )
}
