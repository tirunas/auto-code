import axios from 'axios'

export const api = axios.create({
  baseURL: 'http://localhost:48000',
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
  featureId: string | null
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

export interface Feature {
  id: string
  projectId: string
  name: string
  rawBrief: string
  refinedSpec: string | null
  status: 'pending' | 'refining' | 'planning' | 'active' | 'done'
  order: number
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
  create: (data: { title: string; rawBrief: string; workspacePath?: string }) =>
    api.post<Project>('/projects', data).then(r => r.data),
}

export const featuresApi = {
  listByProject: (projectId: string) =>
    api.get<Feature[]>(`/features?projectId=${projectId}`).then(r => r.data),
  create: (data: { projectId: string; name: string; rawBrief: string }) =>
    api.post<Feature>('/features', data).then(r => r.data),
  start: (id: string) => api.post<{ ok: boolean; error?: string }>(`/features/${id}/start`).then(r => r.data),
  stop: (id: string) => api.post<{ ok: boolean; error?: string }>(`/features/${id}/stop`).then(r => r.data),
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
  execute: (id: string, projectId: string, project: { title: string; tech_stack: string[] }) =>
    api.post(`/tickets/${id}/execute`, { projectId, project }).then(r => r.data),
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
