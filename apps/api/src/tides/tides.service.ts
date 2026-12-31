import {
  BadGatewayException,
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TideMonthCache } from './entities/tide-month-cache.entity';

const TABUA_BASE = 'https://tabuamare.api.br/api/v2';
const HARBOR_ID = 'ba03';
const LOCATION_LABEL = 'Praia de Piatã · Porto de Salvador';
const TIMEZONE = 'America/Bahia';
const BABA_HOUR = 9;
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export type TideKind = 'HIGH' | 'LOW';

export type TideEvent = {
  time: string;
  hour: number;
  minute: number;
  level: number;
  kind: TideKind;
  label: string;
};

export type TideDay = {
  day: number;
  weekday: string;
  isSaturday: boolean;
  isToday: boolean;
  events: TideEvent[];
  babaHint: string | null;
};

export type TideMonth = {
  location: string;
  harborId: string;
  harborName: string;
  timezone: string;
  meanLevel: number;
  year: number;
  month: number;
  monthName: string;
  source: string;
  days: TideDay[];
};

export type TideNow = {
  location: string;
  harborName: string;
  timezone: string;
  meanLevel: number;
  now: string;
  date: string;
  today: TideDay | null;
  nextEvent: (TideEvent & { day: number; weekday: string }) | null;
  trend: 'RISING' | 'FALLING' | null;
  trendLabel: string;
};

type CacheEntry = { expires: number; payload: TideMonth };

type TabuaHour = { hour: string; level: number };
type TabuaDay = { weekday_name: string; day: number; hours: TabuaHour[] };
type TabuaMonth = { month_name: string; month: number; days: TabuaDay[] };
type TabuaHarbor = {
  id: string;
  year: number;
  harbor_name: string;
  timezone: string;
  mean_level: number;
  months: TabuaMonth[];
};
type TabuaResponse = {
  data?: TabuaHarbor[];
  error?: { code?: number; message?: string };
};

@Injectable()
export class TidesService {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inflight = new Map<string, Promise<TideMonth>>();

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(TideMonthCache)
    private readonly cacheRepo: Repository<TideMonthCache>,
  ) {}

  async getMonth(month?: number): Promise<TideMonth> {
    const now = this.nowInBahia();
    const targetMonth = month ?? now.month;
    if (!Number.isInteger(targetMonth) || targetMonth < 1 || targetMonth > 12) {
      throw new BadRequestException('Mês inválido (use 1 a 12)');
    }
    return this.loadMonth(now.year, targetMonth, now);
  }

  async getNow(): Promise<TideNow> {
    const now = this.nowInBahia();
    const month = await this.loadMonth(now.year, now.month, now);
    const today =
      month.days.find((d) => d.day === now.day) ?? month.days[0] ?? null;

    const upcoming: Array<TideEvent & { day: number; weekday: string }> = [];
    for (const day of month.days) {
      if (day.day < now.day) continue;
      for (const event of day.events) {
        if (day.day === now.day) {
          const eventMinutes = event.hour * 60 + event.minute;
          const nowMinutes = now.hour * 60 + now.minute;
          if (eventMinutes < nowMinutes) continue;
        }
        upcoming.push({ ...event, day: day.day, weekday: day.weekday });
      }
    }

    let nextEvent = upcoming[0] ?? null;
    if (!nextEvent && now.month < 12) {
      const nextMonth = await this.loadMonth(now.year, now.month + 1, now);
      const first = nextMonth.days[0];
      const firstEvent = first?.events[0];
      if (first && firstEvent) {
        nextEvent = {
          ...firstEvent,
          day: first.day,
          weekday: first.weekday,
        };
      }
    }

    const trend = nextEvent
      ? nextEvent.kind === 'HIGH'
        ? 'RISING'
        : 'FALLING'
      : null;

    return {
      location: month.location,
      harborName: month.harborName,
      timezone: month.timezone,
      meanLevel: month.meanLevel,
      now: `${String(now.hour).padStart(2, '0')}:${String(now.minute).padStart(2, '0')}`,
      date: `${now.year}-${String(now.month).padStart(2, '0')}-${String(now.day).padStart(2, '0')}`,
      today,
      nextEvent,
      trend,
      trendLabel:
        trend === 'RISING'
          ? 'Maré enchendo — próxima é preamar (alta)'
          : trend === 'FALLING'
            ? 'Maré vazando — próxima é baixa-mar'
            : 'Sem próximo horário neste mês',
    };
  }

  private async loadMonth(
    year: number,
    month: number,
    now: BahiaNow,
  ): Promise<TideMonth> {
    const key = `${HARBOR_ID}:${year}:${month}`;
    const cached = this.cache.get(key);
    if (cached && cached.expires > Date.now()) {
      return this.withTodayFlags(cached.payload, now);
    }

    const pending = this.inflight.get(key);
    if (pending) {
      return this.withTodayFlags(await pending, now);
    }

    const task = this.resolveMonth(key, year, month, now);
    this.inflight.set(key, task);
    try {
      return this.withTodayFlags(await task, now);
    } finally {
      this.inflight.delete(key);
    }
  }

  private async resolveMonth(
    key: string,
    year: number,
    month: number,
    now: BahiaNow,
  ): Promise<TideMonth> {
    const stored = await this.readStored(year, month);
    if (stored) {
      this.remember(key, stored, year);
      return stored;
    }

    try {
      const payload = await this.fetchRemoteMonth(year, month, now);
      this.remember(key, payload, year);
      await this.writeStored(payload);
      return payload;
    } catch (error) {
      const stale =
        this.cache.get(key)?.payload ?? (await this.readStored(year, month));
      if (stale) {
        this.remember(key, stale, year);
        return stale;
      }
      throw error;
    }
  }

  private async fetchRemoteMonth(
    year: number,
    month: number,
    now: BahiaNow,
  ): Promise<TideMonth> {
    const url = `${TABUA_BASE}/tabua-mare/${HARBOR_ID}/${month}/${encodeURIComponent('[1-31]')}?year=${year}`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'BabaTJBA/1.0 (uso interno do grupo)',
    };
    const apiKey = this.config.get<string>('TABUA_MARE_API_KEY');
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    let res: Response;
    try {
      res = await fetch(url, { headers });
    } catch {
      throw new BadGatewayException(
        'Não foi possível consultar a tábua de marés',
      );
    }

    if (res.status === 429) {
      throw new BadGatewayException(
        'Limite da API de marés atingido. Tente de novo em instantes.',
      );
    }

    let body: TabuaResponse;
    try {
      body = (await res.json()) as TabuaResponse;
    } catch {
      throw new BadGatewayException('Resposta inválida da tábua de marés');
    }

    if (!res.ok || body.error || !body.data?.[0]) {
      throw new BadGatewayException(
        body.error?.message ?? 'Tábua de marés indisponível no momento',
      );
    }

    const harbor = body.data[0];
    const monthBlock =
      harbor.months.find((m) => m.month === month) ?? harbor.months[0];
    if (!monthBlock) {
      throw new BadGatewayException('Mês não encontrado na tábua de marés');
    }

    const meanLevel = Number(harbor.mean_level);
    return {
      location: LOCATION_LABEL,
      harborId: harbor.id ?? HARBOR_ID,
      harborName: harbor.harbor_name,
      timezone: harbor.timezone || 'UTC -03.0',
      meanLevel: roundLevel(meanLevel),
      year: harbor.year || year,
      month: monthBlock.month,
      monthName: monthBlock.month_name || MONTH_NAMES[month - 1],
      source: 'https://tabuamare.api.br/',
      days: monthBlock.days.map((d) =>
        this.toTideDay(
          d,
          meanLevel,
          harbor.year || year,
          monthBlock.month,
          now,
        ),
      ),
    };
  }

  private remember(key: string, payload: TideMonth, year: number) {
    this.cache.set(key, { expires: cacheExpiresAt(year), payload });
  }

  private async readStored(
    year: number,
    month: number,
  ): Promise<TideMonth | null> {
    const row = await this.cacheRepo.findOne({
      where: { harborId: HARBOR_ID, year, month },
    });
    if (!row?.payload?.days?.length) return null;
    if (row.payload.year !== year || row.payload.month !== month) return null;
    return row.payload;
  }

  private async writeStored(payload: TideMonth): Promise<void> {
    const existing = await this.cacheRepo.findOne({
      where: {
        harborId: HARBOR_ID,
        year: payload.year,
        month: payload.month,
      },
    });
    const row =
      existing ??
      this.cacheRepo.create({
        harborId: HARBOR_ID,
        year: payload.year,
        month: payload.month,
      });
    row.payload = payload;
    row.fetchedAt = new Date();
    await this.cacheRepo.save(row);
  }

  private toTideDay(
    raw: TabuaDay,
    meanLevel: number,
    year: number,
    month: number,
    now: BahiaNow,
  ): TideDay {
    const events = raw.hours.map((h) => {
      const [hh, mm] = h.hour.split(':');
      const hour = Number(hh);
      const minute = Number(mm);
      const level = roundLevel(Number(h.level));
      const kind: TideKind = level >= meanLevel ? 'HIGH' : 'LOW';
      return {
        time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
        hour,
        minute,
        level,
        kind,
        label: kind === 'HIGH' ? 'Preamar (alta)' : 'Baixa-mar',
      };
    });

    const weekday = capitalize(raw.weekday_name);
    const isSaturday = normalizeWeekday(raw.weekday_name) === 'sabado';
    const isToday =
      year === now.year && month === now.month && raw.day === now.day;

    return {
      day: raw.day,
      weekday,
      isSaturday,
      isToday,
      events,
      babaHint: isSaturday ? this.babaHint(events, meanLevel) : null,
    };
  }

  private babaHint(events: TideEvent[], meanLevel: number): string {
    const estimated = interpolateLevel(events, BABA_HOUR, 0);
    if (estimated == null) {
      return 'Consulte os horários de alta e baixa para o sábado.';
    }
    const rounded = roundLevel(estimated);
    if (estimated <= meanLevel) {
      return `Por volta das 9h a maré estimada está em ${rounded.toFixed(2)} m — faixa de areia maior, melhor para o baba.`;
    }
    return `Por volta das 9h a maré estimada está em ${rounded.toFixed(2)} m — praia mais estreita; vale chegar com antecedência.`;
  }

  private withTodayFlags(payload: TideMonth, now: BahiaNow): TideMonth {
    return {
      ...payload,
      days: payload.days.map((d) => ({
        ...d,
        isToday:
          payload.year === now.year &&
          payload.month === now.month &&
          d.day === now.day,
      })),
    };
  }

  private nowInBahia(): BahiaNow {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? '0');
    return {
      year: get('year'),
      month: get('month'),
      day: get('day'),
      hour: get('hour'),
      minute: get('minute'),
    };
  }
}

type BahiaNow = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function cacheExpiresAt(year: number): number {
  return Date.parse(`${year + 1}-01-01T03:00:00.000Z`);
}

function roundLevel(value: number): number {
  return Math.round(value * 100) / 100;
}

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function normalizeWeekday(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function interpolateLevel(
  events: TideEvent[],
  hour: number,
  minute: number,
): number | null {
  if (!events.length) return null;
  const t = hour * 60 + minute;
  let prev: TideEvent | null = null;
  let next: TideEvent | null = null;
  for (const event of events) {
    const m = event.hour * 60 + event.minute;
    if (m <= t) prev = event;
    if (m >= t && !next) next = event;
  }
  if (prev && next && prev !== next) {
    const t0 = prev.hour * 60 + prev.minute;
    const t1 = next.hour * 60 + next.minute;
    const span = t1 - t0 || 1;
    const ratio = (t - t0) / span;
    return prev.level + (next.level - prev.level) * ratio;
  }
  return (prev ?? next)?.level ?? null;
}
