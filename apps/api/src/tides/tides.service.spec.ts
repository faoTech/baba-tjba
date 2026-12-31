import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TideMonthCache } from './entities/tide-month-cache.entity';
import { TideMonth, TidesService } from './tides.service';

type CacheWhere = { harborId: string; year: number; month: number };

type CacheRepo = {
  findOne: (opts: { where: CacheWhere }) => Promise<TideMonthCache | null>;
  create: (row: Partial<TideMonthCache>) => TideMonthCache;
  save: (row: TideMonthCache) => Promise<TideMonthCache>;
};

function bahiaYearMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bahia',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  return { year: get('year'), month: get('month') };
}

function tabuaBody(year: number, month: number) {
  return {
    data: [
      {
        id: 'ba03',
        year,
        harbor_name: 'PORTO DE SALVADOR',
        timezone: 'UTC -03.0',
        mean_level: 1.3,
        months: [
          {
            month,
            month_name: 'Teste',
            days: [
              {
                weekday_name: 'quinta',
                day: 1,
                hours: [
                  { hour: '05:16:00', level: 2.13 },
                  { hour: '11:12:00', level: 0.27 },
                ],
              },
            ],
          },
        ],
      },
    ],
    total: 1,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function createRepo(store: Map<string, TideMonthCache>): CacheRepo {
  const keyOf = (harborId: string, year: number, month: number) =>
    `${harborId}:${year}:${month}`;
  return {
    findOne: ({ where }) =>
      Promise.resolve(
        store.get(keyOf(where.harborId, where.year, where.month)) ?? null,
      ),
    create: (row) => row as TideMonthCache,
    save: (row) => {
      store.set(keyOf(row.harborId, row.year, row.month), row);
      return Promise.resolve(row);
    },
  };
}

function createService(repo: CacheRepo) {
  const config = { get: jest.fn().mockReturnValue(undefined) };
  return new TidesService(config as unknown as ConfigService, repo as never);
}

describe('TidesService cache', () => {
  const { year, month } = bahiaYearMonth();
  let store: Map<string, TideMonthCache>;
  let repo: CacheRepo;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    store = new Map();
    repo = createRepo(store);
    fetchMock = jest.fn();
    global.fetch = fetchMock as typeof fetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('consulta a API externa com o ano na query string', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, tabuaBody(year, month)));
    const service = createService(repo);

    await service.getMonth(month);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstCall = fetchMock.mock.calls.at(0) as [string] | undefined;
    expect(firstCall?.[0] ?? '').toContain(`?year=${year}`);
  });

  it('nao chama a API externa de novo no mesmo processo', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, tabuaBody(year, month)));
    const service = createService(repo);

    await service.getMonth(month);
    await service.getMonth(month);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('depois de um restart le o Postgres e nao chama a API externa', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, tabuaBody(year, month)));
    const first = createService(repo);
    const saved = await first.getMonth(month);

    fetchMock.mockClear();
    const restarted = createService(repo);
    const loaded = await restarted.getMonth(month);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(loaded.month).toBe(saved.month);
    expect(loaded.year).toBe(year);
    expect(loaded.days).toHaveLength(1);
  });

  it('coalesce fetches simultaneos do mesmo mes', async () => {
    let release: (value: Response) => void = () => undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const service = createService(repo);

    const pending = Promise.all([
      service.getMonth(month),
      service.getMonth(month),
    ]);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release(jsonResponse(200, tabuaBody(year, month)));
    const [a, b] = await pending;

    expect(a.month).toBe(month);
    expect(b.month).toBe(month);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('em 429 serve o payload antigo do mesmo mes', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, tabuaBody(year, month)));
    const service = createService(repo);
    const first = await service.getMonth(month);

    const cache = (
      service as unknown as {
        cache: Map<string, { expires: number; payload: TideMonth }>;
      }
    ).cache;
    for (const entry of cache.values()) {
      entry.expires = 0;
    }
    store.clear();

    fetchMock.mockResolvedValueOnce(
      jsonResponse(429, { error: { code: 429 } }),
    );
    const stale = await service.getMonth(month);

    expect(stale.days[0]?.events[0]?.time).toBe(first.days[0]?.events[0]?.time);
  });

  it('em 429 sem cache antigo devolve o erro de limite', async () => {
    fetchMock.mockResolvedValue(jsonResponse(429, { error: { code: 429 } }));
    const service = createService(repo);

    await expect(service.getMonth(month)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});
