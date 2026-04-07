import { useState, useEffect, useRef, useCallback } from 'react'
import { getSocket, joinProject } from '../lib/socket'

interface Message {
  role: 'user' | 'agent'
  content: string
}

interface Props {
  projectId: string
  featureId?: string
  onComplete: (spec: Record<string, unknown>) => void
  onBriefSubmit?: (brief: string) => void
  simulatedQuestion?: string
  initialBrief?: string
}

export function RefinementChat({ projectId, onComplete, onBriefSubmit, simulatedQuestion, initialBrief }: Props) {
  const [brief, setBrief] = useState('')
  const [submitted, setSubmitted] = useState(() => !!initialBrief)
  const [messages, setMessages] = useState<Message[]>(() =>
    initialBrief ? [{ role: 'user', content: initialBrief }] : []
  )
  const [answer, setAnswer] = useState('')
  const [waitingForAnswer, setWaitingForAnswer] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  useEffect(() => {
    if (simulatedQuestion) {
      setSubmitted(true)
      setMessages(prev => [...prev, { role: 'agent', content: simulatedQuestion }])
      setWaitingForAnswer(true)
    }
  }, [simulatedQuestion])

  useEffect(() => {
    if (!submitted) return
    const socket = getSocket()

    // Set up listeners BEFORE joining so no events are missed
    const onQuestion = (data: { question: string }) => {
      setMessages(prev => [...prev, { role: 'agent', content: data.question }])
      setWaitingForAnswer(true)
    }
    const onComplete = (data: { spec: Record<string, unknown> }) => {
      setMessages(prev => [...prev, { role: 'agent', content: 'Great! I have everything I need. Generating your project plan...' }])
      setWaitingForAnswer(false)
      onCompleteRef.current(data.spec)
    }

    socket.on('refinement:question', onQuestion)
    socket.on('refinement:complete', onComplete)

    joinProject(projectId)

    return () => {
      socket.off('refinement:question', onQuestion)
      socket.off('refinement:complete', onComplete)
    }
  }, [submitted, projectId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [messages])

  function handleSubmitBrief() {
    if (!brief.trim()) return
    setMessages([{ role: 'user', content: brief }])
    setSubmitted(true)
    onBriefSubmit?.(brief)
  }

  if (!submitted) {
    return (
      <div className="space-y-4">
        <textarea
          placeholder="Describe your project idea in detail..."
          value={brief}
          onChange={e => setBrief(e.target.value)}
          rows={6}
          className="w-full px-4 py-3 rounded-lg text-sm outline-none transition-all resize-none"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            color: 'var(--foreground)',
            fontFamily: 'var(--font-sans)',
          }}
          onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,210,255,0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0,210,255,0.08)' }}
          onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'none' }}
        />
        <button
          onClick={handleSubmitBrief}
          disabled={!brief.trim()}
          className="px-5 py-2.5 text-sm font-medium rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            background: brief.trim() ? 'var(--primary)' : 'var(--secondary)',
            color: brief.trim() ? 'var(--primary-foreground)' : 'var(--muted-foreground)',
            fontFamily: 'var(--font-mono)',
          }}
          onMouseEnter={e => { if (brief.trim()) e.currentTarget.style.boxShadow = '0 0 20px rgba(0,210,255,0.4)' }}
          onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
        >
          submit brief →
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div
        className="rounded-xl p-4 h-96 overflow-y-auto space-y-4"
        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
      >
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'agent' && (
              <div
                className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center mr-2 mt-0.5"
                style={{ background: 'rgba(0,210,255,0.15)', border: '1px solid rgba(0,210,255,0.3)' }}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--primary)' }}>ai</span>
              </div>
            )}
            <div
              className="max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed"
              style={
                msg.role === 'user'
                  ? { background: 'rgba(0,210,255,0.12)', color: 'var(--foreground)', border: '1px solid rgba(0,210,255,0.2)' }
                  : { background: 'var(--secondary)', color: 'var(--foreground)', border: '1px solid var(--border)' }
              }
            >
              {msg.content}
            </div>
          </div>
        ))}
        {!waitingForAnswer && messages.length > 0 && messages[messages.length - 1].role === 'user' && (
          <div className="flex justify-start">
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center mr-2"
              style={{ background: 'rgba(0,210,255,0.15)', border: '1px solid rgba(0,210,255,0.3)' }}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--primary)' }}>ai</span>
            </div>
            <div
              className="px-4 py-2.5 rounded-xl text-sm"
              style={{ background: 'var(--secondary)', border: '1px solid var(--border)', color: 'var(--muted-foreground)' }}
            >
              <span className="inline-flex gap-1">
                <span className="animate-bounce" style={{ animationDelay: '0ms' }}>·</span>
                <span className="animate-bounce" style={{ animationDelay: '150ms' }}>·</span>
                <span className="animate-bounce" style={{ animationDelay: '300ms' }}>·</span>
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {waitingForAnswer && (
        <div className="flex gap-2">
          <input
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            placeholder="Your answer..."
            className="flex-1 px-4 py-2.5 rounded-lg text-sm outline-none transition-all"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              color: 'var(--foreground)',
              fontFamily: 'var(--font-sans)',
            }}
            onFocus={e => { e.currentTarget.style.borderColor = 'rgba(0,210,255,0.5)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
            onKeyDown={e => e.key === 'Enter' && handleSendAnswer()}
          />
          <button
            onClick={handleSendAnswer}
            disabled={!answer.trim()}
            className="px-4 py-2.5 text-sm font-medium rounded-lg transition-all disabled:opacity-40"
            style={{
              background: 'var(--primary)',
              color: 'var(--primary-foreground)',
              fontFamily: 'var(--font-mono)',
            }}
            onMouseEnter={e => { if (answer.trim()) e.currentTarget.style.boxShadow = '0 0 16px rgba(0,210,255,0.4)' }}
            onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none' }}
          >
            send
          </button>
        </div>
      )}
    </div>
  )

  function handleSendAnswer() {
    if (!answer.trim()) return
    setMessages(prev => [...prev, { role: 'user', content: answer }])
    getSocket().emit('refinement:answer', { projectId, featureId, answer })
    setAnswer('')
    setWaitingForAnswer(false)
  }
}
