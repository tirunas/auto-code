import axios from 'axios'

export const api = axios.create({
  baseURL: 'http://localhost:3000',
  headers: { 'Content-Type': 'application/json' },
})

export interface Project {
  id: string
  title: string
  rawBrief: string
  refinedSpec: string | null
  status: 'draft' | 'refining' | 'planning' | 'active' | 'done'
  createdAt: string
}

export interface Phase {
  id: string
  projectId: string
  title: string
  order: number
  status: 'pending' | 'in_progress' | 'done'
}

export interface Ticket {
  id: string
  phaseId: string
  title: string
  description: string
  acceptanceCriteria: string
  status: 'pending' | 'in_progress' | 'blocked' | 'done'
  blockedReason: string | null
  createdAt: string
}

export interface Notification {
  id: string
  projectId: string
  ticketId: string | null
  message: string
  read: boolean
  createdAt: string
}

export const projectsApi = {
  list: () => api.get<Project[]>('/projects').then(r => r.data),
  get: (id: string) => api.get<Project>(`/projects/${id}`).then(r => r.data),
  create: (data: { title: string; rawBrief: string }) =>
    api.post<Project>('/projects', data).then(r => r.data),
}

export const phasesApi = {
  listByProject: (projectId: string) =>
    api.get<Phase[]>(`/phases?projectId=${projectId}`).then(r => r.data),
}

export const ticketsApi = {
  listByPhase: (phaseId: string) =>
    api.get<Ticket[]>(`/tickets?phaseId=${phaseId}`).then(r => r.data),
  unblock: (id: string, answer: string) =>
    api.patch<Ticket>(`/tickets/${id}/unblock`, { answer }).then(r => r.data),
}

export const notificationsApi = {
  list: (projectId: string) =>
    api.get<Notification[]>(`/notifications?projectId=${projectId}`).then(r => r.data),
  unreadCount: (projectId: string) =>
    api.get<{ count: number }>(`/notifications/unread-count?projectId=${projectId}`).then(r => r.data.count),
  markRead: (id: string) =>
    api.patch<Notification>(`/notifications/${id}/read`).then(r => r.data),
  markAllRead: (projectId: string) =>
    api.patch(`/notifications/mark-all-read?projectId=${projectId}`),
}
