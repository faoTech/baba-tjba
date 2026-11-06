import { Injectable } from '@nestjs/common';
import { MatchesService } from './matches.service';

export type MatchSharePayload = {
  matchId: string;
  title: string;
  startsAt: string;
  location: string;
  durationMinutes: number;
  playersPerSide: number;
  tactic: string;
  type: string;
  status: string;
  blueCaptainName: string | null;
  yellowCaptainName: string | null;
  blueTeamColor: string;
  yellowTeamColor: string;
  slogan: string;
  whatsappText: string;
  appLink: string;
};

@Injectable()
export class ShareService {
  constructor(private readonly matchesService: MatchesService) {}

  async getPayload(
    matchId: string,
    appBaseUrl = 'http://localhost:3000',
  ): Promise<MatchSharePayload> {
    const match = await this.matchesService.getPublic(matchId);
    const starts = new Date(match.startsAt);
    const dateStr = starts.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const timeStr = starts.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const title = match.title || 'Baba Amigos do TJBA';
    const appLink = `${appBaseUrl.replace(/\/$/, '')}/partidas/${matchId}`;
    const captains =
      match.blueCaptainName || match.yellowCaptainName
        ? `Capitães: ${match.blueCaptainName ?? '—'} × ${match.yellowCaptainName ?? '—'}`
        : '';

    const whatsappText = [
      `⚽ *${title}*`,
      `📍 ${match.location}`,
      `📅 ${dateStr}`,
      `🕖 ${timeStr}`,
      `👕 ${match.playersPerSide} de cada lado · ${match.tactic}`,
      captains,
      '',
      '_Futebol é amizade!_',
      `Baba Amigos do TJBA · Desde 1991`,
      '',
      appLink,
    ]
      .filter(Boolean)
      .join('\n');

    return {
      matchId: match.id,
      title,
      startsAt: starts.toISOString(),
      location: match.location,
      durationMinutes: match.durationMinutes,
      playersPerSide: match.playersPerSide,
      tactic: match.tactic,
      type: match.type,
      status: match.status,
      blueCaptainName: match.blueCaptainName ?? null,
      yellowCaptainName: match.yellowCaptainName ?? null,
      blueTeamColor: match.blueTeamColor,
      yellowTeamColor: match.yellowTeamColor,
      slogan: 'Futebol é amizade!',
      whatsappText,
      appLink,
    };
  }
}
