"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { apiGetRankings, type RankingRow } from "@/lib/api";

function RankingTable({
  title,
  rows,
  suffix,
}: {
  title: string;
  rows: RankingRow[];
  suffix?: string;
}) {
  return (
    <section className="rounded-xl border-2 border-[var(--baba-blue)]/15 bg-white p-4">
      <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-[var(--baba-blue)]">
        {title}
      </h2>
      <ol className="mt-3 space-y-2">
        {rows.slice(0, 15).map((row, index) => (
          <li
            key={row.key}
            className="flex items-center justify-between rounded-md bg-[var(--baba-sand)] px-3 py-2 text-sm font-semibold"
          >
            <span>
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--baba-blue)] text-xs font-extrabold text-white">
                {index + 1}
              </span>
              {row.name}
              {row.isGuest && (
                <span className="ml-1 text-xs text-[var(--baba-ink)]/50">
                  (convidado)
                </span>
              )}
              {row.matches != null && (
                <span className="ml-2 text-xs text-[var(--baba-ink)]/50">
                  {row.matches} jogos
                </span>
              )}
            </span>
            <span className="font-extrabold text-[var(--baba-blue)]">
              {Number.isInteger(row.value) ? row.value : row.value.toFixed(1)}
              {suffix}
            </span>
          </li>
        ))}
        {rows.length === 0 && (
          <li className="text-sm text-[var(--baba-ink)]/70">
            Sem dados nesta season ainda.
          </li>
        )}
      </ol>
    </section>
  );
}

export default function RankingsPage() {
  const { ready, accessToken } = useRequireAuth();
  const year = new Date().getFullYear();

  const rankingsQuery = useQuery({
    queryKey: ["rankings", year],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiGetRankings(accessToken!, year),
  });

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const data = rankingsQuery.data;

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Rankings {year}
      </h1>
      <p className="mt-1 text-sm font-medium text-[var(--baba-ink)]/80">
        Artilharia, assistências e média de notas da season.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <RankingTable title="Artilharia" rows={data?.goals ?? []} />
        <RankingTable title="Assistências" rows={data?.assists ?? []} />
        <RankingTable title="Notas (média)" rows={data?.ratings ?? []} />
      </div>
    </AppShell>
  );
}
