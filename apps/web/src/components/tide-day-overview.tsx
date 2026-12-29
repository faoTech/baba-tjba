"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Waves } from "lucide-react";
import { ApiError, apiTidesMonth, type TideDay, type TideEvent, type TideMonth } from "@/lib/api";

type DateParts = { year: number; month: number; day: number; hour: number; minute: number };
type Point = TideEvent & { at: number };

const DAY_MINUTES = 24 * 60;

function bahiaParts(date: Date): DateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bahia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

function shiftDay({ year, month, day }: DateParts, offset: number) {
  const d = new Date(Date.UTC(year, month - 1, day + offset));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function findDay(data: TideMonth | undefined, target: { year: number; month: number; day: number }) {
  // A API de marés só publica um ano; não reaproveitar dados de outro ano.
  if (!data || data.year !== target.year || data.month !== target.month) return undefined;
  return data.days.find((d) => d.day === target.day);
}

function toPoints(day: TideDay | undefined, offset: number): Point[] {
  return (day?.events ?? []).map((e) => ({
    ...e,
    at: offset * DAY_MINUTES + e.hour * 60 + e.minute,
  }));
}

function estimateAt(points: Point[], at: number) {
  const prev = [...points].reverse().find((p) => p.at <= at);
  const next = points.find((p) => p.at > at);
  const rising = next ? next.kind === "HIGH" : prev ? prev.kind === "LOW" : null;
  let level: number | null = null;
  if (prev && next) {
    const ratio = (at - prev.at) / (next.at - prev.at);
    // Interpolação por cosseno, que acompanha a curva da maré.
    level = prev.level + ((next.level - prev.level) * (1 - Math.cos(Math.PI * ratio))) / 2;
  }
  return { level, rising, next };
}

function meters(level: number) {
  return `${level.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function useTideMonth(token: string, month: number, enabled = true) {
  return useQuery({
    queryKey: ["tides-month", month],
    enabled,
    staleTime: 60 * 60 * 1000,
    retry: 1,
    queryFn: () => apiTidesMonth(token, month),
  });
}

export function TideDayOverview({
  token,
  startsLocal,
}: {
  token: string;
  startsLocal: string;
}) {
  const chosen = startsLocal ? new Date(startsLocal) : null;
  const hasChoice = chosen != null && !Number.isNaN(chosen.getTime());
  const target = bahiaParts(hasChoice ? chosen : new Date());
  const before = shiftDay(target, -1);
  const after = shiftDay(target, 1);

  const monthQuery = useTideMonth(token, target.month);
  const day = findDay(monthQuery.data, target);
  const beforeQuery = useTideMonth(token, before.month, hasChoice && Boolean(day) && before.year === target.year);
  const afterQuery = useTideMonth(token, after.month, hasChoice && Boolean(day) && after.year === target.year);

  const dateLabel = `${pad(target.day)}/${pad(target.month)}`;
  const timeLabel = `${pad(target.hour)}:${pad(target.minute)}`;
  const data = monthQuery.data;

  let estimate: ReturnType<typeof estimateAt> | null = null;
  if (hasChoice && day) {
    const points = [
      ...toPoints(findDay(beforeQuery.data, before), -1),
      ...toPoints(day, 0),
      ...toPoints(findDay(afterQuery.data, after), 1),
    ];
    estimate = estimateAt(points, target.hour * 60 + target.minute);
  }

  return (
    <section
      aria-label="Maré do dia"
      aria-live="polite"
      className="rounded-lg border-2 border-baba-blue/15 bg-secondary/50 p-3"
    >
      <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-baba-blue">
        <Waves className="size-4" aria-hidden />
        Maré {hasChoice ? "do dia" : "de hoje"} · {day ? `${day.weekday}, ` : ""}
        {dateLabel} · Piatã
      </h3>

      {monthQuery.isLoading ? (
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          Carregando marés…
        </p>
      ) : monthQuery.isError ? (
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          {monthQuery.error instanceof ApiError
            ? monthQuery.error.message
            : "Não foi possível consultar a tábua de marés."}{" "}
          <button
            type="button"
            className="font-extrabold text-baba-blue underline"
            onClick={() => void monthQuery.refetch()}
          >
            Tentar de novo
          </button>
        </p>
      ) : !day || !data ? (
        <p className="mt-2 text-sm font-semibold text-muted-foreground">
          {data && data.year !== target.year
            ? `A tábua de marés de ${target.year} não está disponível. No momento só há dados de ${data.year}.`
            : "Sem dados de maré para este dia."}
        </p>
      ) : (
        <>
          {estimate && estimate.rising != null && (
            <div className="mt-2">
              <p className="text-sm font-extrabold text-baba-ink">
                Às {timeLabel}: maré {estimate.rising ? "enchendo" : "vazando"}
                {estimate.level != null && ` · cerca de ${meters(estimate.level)}`}
              </p>
              <p className="text-xs font-semibold text-muted-foreground">
                {estimate.level != null &&
                  (estimate.level <= data.meanLevel
                    ? "Faixa de areia maior, melhor para o baba. "
                    : "Praia mais estreita; vale chegar com antecedência. ")}
                {estimate.next &&
                  `Próxima ${estimate.next.kind === "HIGH" ? "alta" : "baixa"} às ${estimate.next.time}${estimate.next.at >= DAY_MINUTES ? " do dia seguinte" : ""}.`}
              </p>
            </div>
          )}
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {day.events.map((event) => {
              const high = event.kind === "HIGH";
              const Icon = high ? ArrowUp : ArrowDown;
              return (
                <li
                  key={event.time}
                  className={`rounded-md px-2.5 py-1.5 ${
                    high ? "bg-baba-blue text-white" : "bg-baba-yellow text-baba-blue-deep"
                  }`}
                >
                  <span className="flex items-center gap-1 text-xs font-bold">
                    <Icon className="size-3.5" aria-hidden />
                    {high ? "Alta" : "Baixa"} · {meters(event.level)}
                  </span>
                  <span className="text-base font-extrabold">{event.time}</span>
                </li>
              );
            })}
          </ul>
          {!hasChoice && (
            <p className="mt-2 text-xs font-semibold text-muted-foreground">
              Escolha a data e a hora para ver a maré no horário da partida.
            </p>
          )}
        </>
      )}
    </section>
  );
}
