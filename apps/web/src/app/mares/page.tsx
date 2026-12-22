"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  apiTidesMonth,
  apiTidesNow,
  type TideDay,
  type TideEvent,
} from "@/lib/api";

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function TideChip({ event }: { event: TideEvent }) {
  const high = event.kind === "HIGH";
  return (
    <span
      className={`inline-flex min-w-[7.5rem] flex-col rounded-md px-2 py-1 text-left ${
        high
          ? "bg-baba-blue text-white"
          : "bg-baba-yellow text-baba-blue-deep"
      }`}
    >
      <span className="text-[10px] font-extrabold uppercase tracking-wide">
        {high ? "Alta" : "Baixa"}
      </span>
      <span className="text-sm font-extrabold">{event.time}</span>
      <span className="text-[11px] font-semibold opacity-90">
        {event.level.toFixed(2)} m
      </span>
    </span>
  );
}

function DayCard({ day }: { day: TideDay }) {
  return (
    <Card
      className={`border-2 ${
        day.isToday
          ? "border-baba-yellow shadow-sm"
          : day.isSaturday
            ? "border-baba-blue/40"
            : "border-baba-blue/15"
      }`}
    >
      <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2 pb-2">
        <CardTitle className="text-base font-extrabold text-baba-blue">
          {String(day.day).padStart(2, "0")} · {day.weekday}
        </CardTitle>
        <div className="flex gap-2 text-[10px] font-extrabold uppercase">
          {day.isToday && (
            <Badge className="bg-baba-yellow font-extrabold text-baba-blue-deep">
              Hoje
            </Badge>
          )}
          {day.isSaturday && (
            <Badge className="bg-baba-blue font-extrabold text-white">
              Dia de baba
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex flex-wrap gap-2">
          {day.events.map((event) => (
            <TideChip key={`${day.day}-${event.time}`} event={event} />
          ))}
        </div>
        {day.babaHint && (
          <p className="mt-3 text-sm font-semibold text-muted-foreground">
            {day.babaHint}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function MaresPage() {
  const { ready, accessToken } = useRequireAuth();
  const currentMonth = new Date().getMonth() + 1;
  const [month, setMonth] = useState(currentMonth);

  const nowQuery = useQuery({
    queryKey: ["tides-now"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiTidesNow(accessToken!),
  });

  const monthQuery = useQuery({
    queryKey: ["tides-month", month],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiTidesMonth(accessToken!, month),
  });

  const saturdays = useMemo(
    () => (monthQuery.data?.days ?? []).filter((d) => d.isSaturday),
    [monthQuery.data],
  );

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const now = nowQuery.data;
  const table = monthQuery.data;

  return (
    <AppShell>
      <PageHeader
        title="Tábua das marés"
        description="Bahia · Praia de Piatã. Horários de maré alta e baixa para planejar o baba."
      />

      {nowQuery.isError && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          Não foi possível carregar a maré de agora.
        </p>
      )}

      {now && (
        <Card className="mt-5 border-2 border-baba-blue/20">
          <CardHeader className="gap-1 pb-2">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
              Agora em Piatã · {now.now}
            </CardTitle>
            <p className="text-lg font-extrabold text-baba-blue">
              {now.trendLabel}
            </p>
            {now.nextEvent && (
              <p className="text-sm font-semibold">
                Próxima {now.nextEvent.kind === "HIGH" ? "alta" : "baixa"}:{" "}
                {now.nextEvent.weekday}{" "}
                {String(now.nextEvent.day).padStart(2, "0")} às{" "}
                {now.nextEvent.time} ({now.nextEvent.level.toFixed(2)} m)
              </p>
            )}
          </CardHeader>
          {now.today && (
            <CardContent className="flex flex-wrap gap-2 pt-0">
              {now.today.events.map((event) => (
                <TideChip key={`today-${event.time}`} event={event} />
              ))}
            </CardContent>
          )}
        </Card>
      )}

      <div className="mt-6 flex items-center justify-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Mês anterior"
          onClick={() => setMonth((m) => Math.max(1, m - 1))}
          disabled={month <= 1}
          className="size-10 border-baba-blue text-baba-blue"
        >
          <ChevronLeft className="size-5" />
        </Button>
        <p className="min-w-[10rem] text-center text-sm font-extrabold text-baba-blue">
          {MONTHS[month - 1]} {table?.year ?? ""}
        </p>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Próximo mês"
          onClick={() => setMonth((m) => Math.min(12, m + 1))}
          disabled={month >= 12}
          className="size-10 border-baba-blue text-baba-blue"
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>

      {monthQuery.isLoading && (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
      {monthQuery.isError && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          Não foi possível carregar a tábua deste mês.
        </p>
      )}

      {saturdays.length > 0 && (
        <section className="mt-5">
          <h2 className="text-sm font-extrabold uppercase text-baba-blue">
            Sábados do mês
          </h2>
          <ul className="mt-3 space-y-3">
            {saturdays.map((day) => (
              <li key={`sat-${day.day}`}>
                <DayCard day={day} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {table && (
        <section className="mt-6">
          <h2 className="text-sm font-extrabold uppercase text-baba-blue">
            Todos os dias
          </h2>
          <ul className="mt-3 space-y-3">
            {table.days.map((day) => (
              <li key={day.day}>
                <DayCard day={day} />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs font-medium text-muted-foreground">
            Fonte:{" "}
            <a
              href="https://tabuamare.api.br/"
              target="_blank"
              rel="noreferrer"
              className="font-bold text-baba-blue underline-offset-2 hover:underline"
            >
              Tábua de Maré API
            </a>{" "}
            · {table.harborName} · nível médio {table.meanLevel.toFixed(2)} m ·{" "}
            {table.timezone}. Os horários são da tábua oficial do porto; a
            estimativa das 9h é aproximada para o baba.
          </p>
        </section>
      )}
    </AppShell>
  );
}