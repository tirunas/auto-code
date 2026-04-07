import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { featuresApi } from '../lib/api'
import { RefinementChat } from './RefinementChat'

interface Props {
  projectId: string
  onClose: () => void
}

export function AddFeatureModal({ projectId, onClose }: Props) {
  const queryClient = useQueryClient()
  const [featureName, setFeatureName] = useState('')
  const [createdFeatureId, setCreatedFeatureId] = useState<string | null>(null)
  const [step, setStep] = useState<'name' | 'chat'>('name')

  const createMutation = useMutation({
    mutationFn: (data: { name: string; rawBrief: string }) =>
      featuresApi.create({ projectId, ...data }),
    onSuccess: (feature) => {
      setCreatedFeatureId(feature.id)
      setStep('chat')
      queryClient.invalidateQueries({ queryKey: ['features', projectId] })
    },
  })

  function handleNameSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!featureName.trim()) return
    // brief is empty string initially; RefinementChat will handle the brief submission
    createMutation.mutate({ name: featureName.trim(), rawBrief: featureName.trim() })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="w-full max-w-xl rounded-2xl p-6 flex flex-col gap-5"
        style={{
          background: 'var(--background)',
          border: '1px solid var(--border)',
          boxShadow: '0 0 60px rgba(0,210,255,0.08)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2
            className="text-xl font-bold"
            style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.03em', color: 'var(--foreground)' }}
          >
            Add Feature
          </h2>
          <button
            onClick={onClose}
            className="text-sm px-3 py-1 rounded"
            style={{ color: 'var(--muted-foreground)', background: 'var(--secondary)', border: '1px solid var(--border)' }}
          >
            ✕
          </button>
        </div>

        {step === 'name' && (
          <form onSubmit={handleNameSubmit} className="space-y-4">
            <div>
              <label
                className="block text-xs mb-1.5"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}
              >
                feature name
              </label>
              <input
                value={featureName}
                onChange={e => setFeatureName(e.target.value)}
                placeholder="e.g. User Authentication, Export PDF..."
                autoFocus
                className="w-full px-4 py-2.5 rounded-lg text-sm outline-none"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  color: 'var(--foreground)',
                  fontFamily: 'var(--font-sans)',
                }}
                onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,210,255,0.5)' }}
                onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
              />
            </div>
            <button
              type="submit"
              disabled={!featureName.trim() || createMutation.isPending}
              className="px-5 py-2.5 text-sm font-medium rounded-lg transition-all disabled:opacity-40"
              style={{
                background: 'var(--primary)',
                color: 'var(--primary-foreground)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {createMutation.isPending ? 'creating...' : 'next →'}
            </button>
          </form>
        )}

        {step === 'chat' && createdFeatureId && (
          <div className="space-y-3">
            <p className="text-xs" style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted-foreground)' }}>
              feature: <span style={{ color: 'var(--primary)' }}>{featureName}</span>
            </p>
            <RefinementChat
              projectId={projectId}
              featureId={createdFeatureId}
              onComplete={() => {
                queryClient.invalidateQueries({ queryKey: ['features', projectId] })
                onClose()
              }}
              onBriefSubmit={() => {}}
              initialBrief={featureName}
            />
          </div>
        )}
      </div>
    </div>
  )
}
