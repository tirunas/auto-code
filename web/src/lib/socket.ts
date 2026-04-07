import { io, Socket } from 'socket.io-client'

let socket: Socket | null = null

export function getSocket(): Socket {
  if (!socket) {
    socket = io('http://localhost:48000', { autoConnect: false })
  }
  return socket
}

export function joinProject(projectId: string): void {
  const s = getSocket()
  if (!s.connected) s.connect()
  s.emit('join:project', projectId)
}

export function disconnectSocket(): void {
  if (socket?.connected) {
    socket.disconnect()
  }
}
