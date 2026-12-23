"use client";

import { MatchType, matchStatusLabel } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiBaviStandings,
  apiBaviSync,
  apiCreateMatch,
  apiListMatches,
} from "@/lib/api";

export default function BaviPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const year = new Date().getFullYear();
  const queryClient = useQueryClient();
  const [startsLocal, setStartsLocal] = useState("");

  const standingsQuery = useQuery({
    queryKey: ["bavi", year],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiBaviStandings(accessToken!, year),
  });

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiListMatches(accessToken!),
  });

  const baviMatches = (matchesQuery.data ?? []).filter(
    (m) => m.type === "BAVI",
  );

  const createMutation = useMutation({
    mutationFn: () => {
      if (!startsLocal) throw new Error("Informe data/hora");
      return apiCreateMatch(accessToken!, {
        startsAt: new Date(startsLocal).toISOString(),
        type: MatchType.BAVI,
        title: `BaVi ${year}`,
        location: "Praia de Piatã",
        tactic: "4-3-3",
        playersPerSide: 10,
      });
    },
    onSuccess: () => {
      toast.success("BaVi criado — use presença e escalação Bahia×Vitória");
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
    onError: (e) =>
      toast.error(
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Falha",
      ),
  });

  const syncMutation = useMutation({
    mutationFn: (matchId: string) => apiBaviSync(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Placar BaVi sincronizado");
      void queryClient.invalidateQueries({ queryKey: ["bavi", year] });
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao sincronizar"),
  });

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const s = standingsQuery.data;

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        BaVi {year}
      </h1>
      <p className="mt-1 text-sm font-medium">
        Bahia × Vitória — time grande do ano.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-blue-900 p-5 text-white">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
            Bahia
          </p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold">
            {s?.bahiaWins ?? 0}{" "}
            <span className="text-lg font-bold text-blue-200">vitórias</span>
          </p>
          <p className="text-sm font-semibold text-blue-100">
            {s?.bahiaGoals ?? 0} gols
          </p>
        </div>
        <div className="rounded-2xl bg-red-800 p-5 text-white">
          <p className="text-xs font-bold uppercase tracking-widest text-red-200">
            Vitória
          </p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold">
            {s?.vitoriaWins ?? 0}{" "}
            <span className="text-lg font-bold text-red-200">vitórias</span>
          </p>
          <p className="text-sm font-semibold text-red-100">
            {s?.vitoriaGoals ?? 0} gols
          </p>
        </div>
      </div>

      <p className="mt-4 text-center text-sm font-extrabold text-[var(--baba-blue)]">
        Time grande: {s?.leader ?? "Empate / a definir"}
      </p>

      {isDiretoria && (
        <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
            Novo BaVi
          </h2>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="datetime-local"
              className="flex-1 rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
              value={startsLocal}
              onChange={(e) => setStartsLocal(e.target.value)}
            />
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              className="rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)]"
            >
              Criar BaVi
            </button>
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
          Edições sincronizadas
        </h2>
        <ul className="mt-3 space-y-2">
          {(s?.editions ?? []).map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold ring-1 ring-[var(--baba-blue)]/15"
            >
              <span>
                #{e.editionNumber} {e.matchTitle} — Bahia {e.bahiaScore}×
                {e.vitoriaScore} Vitória
                {e.winner && (
                  <span className="ml-2 text-xs text-[var(--baba-ink)]/60">
                    (venceu {e.winner})
                  </span>
                )}
              </span>
              <Link
                href={`/partidas/${e.matchId}`}
                className="text-xs font-bold text-[var(--baba-blue)] underline"
              >
                Ver partida
              </Link>
            </li>
          ))}
          {(s?.editions.length ?? 0) === 0 && (
            <li className="text-sm text-[var(--baba-ink)]/70">
              Nenhuma edição sincronizada ainda.
            </li>
          )}
        </ul>
      </section>

      {isDiretoria && baviMatches.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
            Sincronizar partida BaVi
          </h2>
          <ul className="mt-2 space-y-2">
            {baviMatches.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--baba-sand)] px-3 py-2 text-sm font-semibold"
              >
                <span>
                  {m.title} · {matchStatusLabel(m.status)}
                </span>
                <button
                  type="button"
                  onClick={() => syncMutation.mutate(m.id)}
                  className="rounded-md bg-[var(--baba-blue)] px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  Sync placar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppShell>
  );
}
