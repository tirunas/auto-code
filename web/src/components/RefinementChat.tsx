import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { getSocket, joinProject } from '../lib/socket'

interface Message {
  role: 'user' | 'agent'
  content: string
}

interface Props {
  projectId: string
  onComplete: (spec: Record<string, unknown>) => void
  onBriefSubmit?: (brief: string) => void
  simulatedQuestion?: string  // for testing only
}

export function RefinementChat({ projectId, onComplete, onBriefSubmit, simulatedQuestion }: Props) {
  const [brief, setBrief] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [answer, setAnswer] = useState('')
  const [waitingForAnswer, setWaitingForAnswer] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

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
    joinProject(projectId)

    socket.on('refinement:question', (data: { question: string }) => {
      setMessages(prev => [...prev, { role: 'agent', content: data.question }])
      setWaitingForAnswer(true)
    })

    socket.on('refinement:complete', (data: { spec: Record<string, unknown> }) => {
      setMessages(prev => [...prev, { role: 'agent', content: 'Great! I have everything I need. Generating your project plan...' }])
      setWaitingForAnswer(false)
      onComplete(data.spec)
    })

    return () => {
      socket.off('refinement:question')
      socket.off('refinement:complete')
    }
  }, [submitted, projectId, onComplete])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [messages])

  function handleSubmitBrief() {
    if (!brief.trim()) return
    setMessages([{ role: 'user', content: brief }])
    setSubmitted(true)
    onBriefSubmit?.(brief)
  }

  function handleSendAnswer() {
    if (!answer.trim()) return
    setMessages(prev => [...prev, { role: 'user', content: answer }])
    getSocket().emit('refinement:answer', { projectId, answer })
    setAnswer('')
    setWaitingForAnswer(false)
  }

  if (!submitted) {
    return (
      <div className="space-y-4">
        <Textarea
          placeholder="Describe your project idea..."
          value={brief}
          onChange={e => setBrief(e.target.value)}
          rows={6}
          className="resize-none"
        />
        <Button onClick={handleSubmitBrief} disabled={!brief.trim()}>
          Submit
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="border rounded-lg p-4 h-96 overflow-y-auto space-y-3 bg-muted/20">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background border'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {!waitingForAnswer && messages.length > 0 && messages[messages.length - 1].role === 'user' && (
          <div className="text-xs text-muted-foreground text-center animate-pulse">Agent is thinking...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {waitingForAnswer && (
        <div className="flex gap-2">
          <Input
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            placeholder="Your answer..."
            onKeyDown={e => e.key === 'Enter' && handleSendAnswer()}
          />
          <Button onClick={handleSendAnswer} disabled={!answer.trim()}>
            Send
          </Button>
        </div>
      )}
    </div>
  )
}
