import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

@Injectable()
export class MatchRealtimeService {
  private server: Server | null = null;

  setServer(server: Server): void {
    this.server = server;
  }

  room(matchId: string): string {
    return `match:${matchId}`;
  }

  emit(matchId: string, event: string, payload: unknown): void {
    this.server?.to(this.room(matchId)).emit(event, payload);
  }
}
