import { TeamColor } from '@baba-tjba/shared';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { LineupService } from './lineup.service';

type AuthedSocket = Socket & { data: { user?: User } };

@WebSocketGateway({
  namespace: '/lineup',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class LineupGateway implements OnGatewayConnection {
  private readonly logger = new Logger(LineupGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
    private readonly lineupService: LineupService,
  ) {}

  async handleConnection(client: AuthedSocket): Promise<void> {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ||
        (client.handshake.headers.authorization?.replace('Bearer ', '') ??
          undefined);

      if (!token) {
        client.emit('error', { message: 'Token JWT obrigatório' });
        client.disconnect();
        return;
      }

      const payload = await this.jwtService.verifyAsync<{ sub: string }>(
        token,
        { secret: this.config.getOrThrow<string>('JWT_SECRET') },
      );
      const user = await this.usersService.findById(payload.sub);
      if (!this.usersService.isAccountActive(user)) {
        client.emit('error', {
          message: this.usersService.accessMessage(user),
        });
        client.disconnect();
        return;
      }
      client.data.user = user;
    } catch {
      client.emit('error', { message: 'Token inválido' });
      client.disconnect();
    }
  }

  private room(matchId: string): string {
    return `match:${matchId}`;
  }

  private requireUser(client: AuthedSocket): User {
    if (!client.data.user) {
      throw new Error('Não autenticado');
    }
    return client.data.user;
  }

  @SubscribeMessage('join_match')
  async joinMatch(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { matchId: string },
  ) {
    try {
      this.requireUser(client);
      const matchId = body?.matchId;
      if (!matchId) {
        return { event: 'error', data: { message: 'matchId obrigatório' } };
      }
      await client.join(this.room(matchId));
      const state = await this.lineupService.getState(matchId);
      client.emit('lineup_state', state);
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao entrar na partida';
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }

  @SubscribeMessage('pick_player')
  async pickPlayer(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    body: {
      matchId: string;
      attendanceId: string;
      team: TeamColor;
      slot?: string | null;
    },
  ) {
    try {
      const user = this.requireUser(client);
      const state = await this.lineupService.pickPlayer(
        body.matchId,
        body.attendanceId,
        body.team,
        user,
        body.slot,
      );
      this.server.to(this.room(body.matchId)).emit('lineup_state', state);
      this.server.to(this.room(body.matchId)).emit('player_picked', {
        attendanceId: body.attendanceId,
        team: body.team,
      });
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao escolher jogador';
      this.logger.warn(message);
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }

  @SubscribeMessage('move_captain')
  async moveCaptain(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { matchId: string; team: TeamColor; slot: string },
  ) {
    try {
      const user = this.requireUser(client);
      const state = await this.lineupService.moveCaptain(
        body.matchId,
        body.team,
        body.slot,
        user,
      );
      this.server.to(this.room(body.matchId)).emit('lineup_state', state);
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao mover o capitão';
      this.logger.warn(message);
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }

  @SubscribeMessage('move_slot')
  async moveSlot(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    body: {
      matchId: string;
      team: TeamColor;
      fromSlot: string;
      toSlot: string;
    },
  ) {
    try {
      const user = this.requireUser(client);
      const state = await this.lineupService.moveSlot(
        body.matchId,
        body.team,
        body.fromSlot,
        body.toSlot,
        user,
      );
      this.server.to(this.room(body.matchId)).emit('lineup_state', state);
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao trocar a posição';
      this.logger.warn(message);
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }

  @SubscribeMessage('unpick_player')
  async unpickPlayer(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { matchId: string; attendanceId: string },
  ) {
    try {
      const user = this.requireUser(client);
      const state = await this.lineupService.unpickPlayer(
        body.matchId,
        body.attendanceId,
        user,
      );
      this.server.to(this.room(body.matchId)).emit('lineup_state', state);
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao desfazer escolha';
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }

  @SubscribeMessage('set_team_tactic')
  async setTeamTactic(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { matchId: string; team: TeamColor; tactic: string },
  ) {
    try {
      const user = this.requireUser(client);
      const state = await this.lineupService.confirmTeamTactic(
        body.matchId,
        body.team,
        body.tactic,
        user,
      );
      this.server.to(this.room(body.matchId)).emit('lineup_state', state);
      this.server.to(this.room(body.matchId)).emit('tactic_changed', {
        team: body.team,
        tactic: body.tactic,
      });
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao alterar tática';
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }

  @SubscribeMessage('set_tactic')
  async setTactic(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { matchId: string; tactic: string },
  ) {
    try {
      const user = this.requireUser(client);
      const state = await this.lineupService.setTactic(
        body.matchId,
        body.tactic,
        user,
      );
      this.server.to(this.room(body.matchId)).emit('lineup_state', state);
      this.server
        .to(this.room(body.matchId))
        .emit('tactic_changed', { tactic: state.tactic });
      return { event: 'lineup_state', data: state };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Falha ao alterar tática';
      client.emit('error', { message });
      return { event: 'error', data: { message } };
    }
  }
}
