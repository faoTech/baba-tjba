import {
  DEFAULT_BANNER_MESSAGE,
  MATCH_MAPS_URL,
  MATCH_VENUE_ADDRESS,
  MatchType,
} from '@baba-tjba/shared';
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
  refereeName: string | null;
  goalkeepers: Array<{ id: string; name: string }>;
  slogan: string;
  bannerMessage: string;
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
    const referee = match.refereeName?.trim()
      ? `Juiz: ${match.refereeName.trim()}`
      : '';
    const goalkeepers =
      match.goalkeepers.length > 0
        ? `Goleiros: ${match.goalkeepers.map((gk) => gk.name).join(', ')}`
        : '';
    const bannerMessage = match.bannerMessage?.trim() || DEFAULT_BANNER_MESSAGE;

    const whatsappText = [
      `*${title}*`,
      match.type === MatchType.BAVI ? '🔵⚪🔴 Bahia × Vitória 🔴⚫' : '',
      `📍 ${match.location}`,
      MATCH_VENUE_ADDRESS,
      MATCH_MAPS_URL,
      `📅 ${dateStr}`,
      `🕖 ${timeStr}`,
      captains,
      referee,
      goalkeepers,
      '',
      bannerMessage,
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
      refereeName: match.refereeName ?? null,
      goalkeepers: match.goalkeepers,
      slogan: 'Futebol é amizade!',
      bannerMessage,
      whatsappText,
      appLink,
    };
  }
}
