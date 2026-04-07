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
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@WebSocketGateway({ cors: { origin: 'http://localhost:48005' } })
export class OrchestratorGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private activeSessions = new Map<string, string>(); // socketId → projectId
  private pendingQuestions = new Map<string, { question: string; turn: number }>(); // projectId → pending question

  constructor(private readonly httpService: HttpService) {}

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
    // Replay pending question if client missed it due to race condition
    const pending = this.pendingQuestions.get(projectId);
    if (pending) {
      client.emit('refinement:question', { project_id: projectId, ...pending });
    }
  }

  @SubscribeMessage('refinement:answer')
  async handleRefinementAnswer(
    @MessageBody() payload: { projectId: string; featureId?: string; answer: string },
    @ConnectedSocket() _client: Socket,
  ) {
    const orchestratorUrl = process.env.ORCHESTRATOR_URL || 'http://localhost:48001';
    try {
      await firstValueFrom(
        this.httpService.post(`${orchestratorUrl}/jobs/answer`, {
          project_id: payload.projectId,
          feature_id: payload.featureId ?? null,
          answer: payload.answer,
        }),
      );
      this.pendingQuestions.delete(payload.projectId);
    } catch (e) {
      console.error('Failed to forward answer to orchestrator', e);
    }
  }

  setPendingQuestion(projectId: string, question: string, turn: number) {
    this.pendingQuestions.set(projectId, { question, turn });
  }

  clearPendingQuestion(projectId: string) {
    this.pendingQuestions.delete(projectId);
  }

  emitToProject(projectId: string, event: string, data: unknown) {
    this.server.to(`project:${projectId}`).emit(event, data);
  }
}
