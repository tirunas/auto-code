import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RefinementChat } from '../components/RefinementChat'
import { projectsApi } from '../lib/api'

export function NewProject() {
  const [title, setTitle] = useState('')
  const [brief, setBrief] = useState('')
  const [workspacePath, setWorkspacePath] = useState('')
  const [projectId, setProjectId] = useState<string | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: (data: { title: string; rawBrief: string; workspacePath?: string }) => projectsApi.create(data),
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
      <h1
        className="text-4xl font-bold mb-2"
        style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', color: 'var(--foreground)' }}
      >
        New Project
      </h1>
      <p className="text-sm mb-10" style={{ color: 'var(--muted-foreground)' }}>
        Describe your idea — the agent will ask clarifying questions to refine it.
      </p>

      {!projectId ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <label
              htmlFor="title"
              className="text-xs font-medium uppercase tracking-widest"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}
            >
              Project Name
            </label>
            <input
              id="title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="My Awesome App"
              className="w-full px-4 py-3 rounded-lg text-sm outline-none transition-all"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                color: 'var(--foreground)',
                fontFamily: 'var(--font-sans)',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,210,255,0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0,210,255,0.08)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'none' }}
            />
          </div>

          <div className="space-y-2">
            <label
              className="text-xs font-medium uppercase tracking-widest"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}
            >
              Existing Codebase <span style={{ color: 'var(--muted-foreground)', fontWeight: 400 }}>(optional)</span>
            </label>
            <input
              value={workspacePath}
              onChange={e => setWorkspacePath(e.target.value)}
              placeholder="~/Projects/my-app  —  leave empty to create a new folder"
              className="w-full px-4 py-3 rounded-lg text-sm outline-none transition-all"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                color: 'var(--foreground)',
                fontFamily: 'var(--font-mono)',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,210,255,0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0,210,255,0.08)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'none' }}
            />
            {workspacePath.trim() && (
              <p className="text-xs" style={{ color: 'rgba(0,210,255,0.7)', fontFamily: 'var(--font-mono)' }}>
                ✓ claude will write code directly into {workspacePath.trim()}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              className="text-xs font-medium uppercase tracking-widest"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}
            >
              Project Brief
            </label>
            <RefinementChat
              projectId="pending"
              onComplete={() => {}}
              onBriefSubmit={submitted => {
                if (!title.trim()) return
                setBrief(submitted)
                createMutation.mutate({
                  title,
                  rawBrief: submitted,
                  ...(workspacePath.trim() ? { workspacePath: workspacePath.trim() } : {}),
                })
              }}
            />
          </div>
        </div>
      ) : (
        <RefinementChat
          projectId={projectId}
          onComplete={handleRefinementComplete}
          initialBrief={brief}
        />
      )}
    </div>
  )
}
