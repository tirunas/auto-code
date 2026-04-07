import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: 'http://localhost:5173' } })
export class OrchestratorGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private activeSessions = new Map<string, string>(); // socketId → projectId

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.activeSessions.delete(client.id);
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join:project')
  handleJoinProject(@MessageBody() projectId: string, @ConnectedSocket() client: Socket) {
    client.join(`project:${projectId}`);
    this.activeSessions.set(client.id, projectId);
  }

  @SubscribeMessage('refinement:answer')
  handleRefinementAnswer(
    @MessageBody() payload: { projectId: string; answer: string },
    @ConnectedSocket() _client: Socket,
  ) {
    // Forwarded to orchestrator in Task 11 (jobs router integration)
    this.server
      .to(`project:${payload.projectId}`)
      .emit('refinement:answer:ack', { received: true });
  }

  emitToProject(projectId: string, event: string, data: unknown) {
    this.server.to(`project:${projectId}`).emit(event, data);
  }
}
