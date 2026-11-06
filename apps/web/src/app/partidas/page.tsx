"use client";

import { MatchType } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { ApiError, apiCreateMatch, apiListMatches } from "@/lib/api";

function formatStartsAt(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function PartidasPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("Baba TJBA");
  const [startsLocal, setStartsLocal] = useState("");
  const [playersPerSide, setPlayersPerSide] = useState(10);

  const matchesQuery = useQuery({
    queryKey: ["matches"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiListMatches(accessToken!),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!startsLocal) throw new Error("Informe data e hora");
      const startsAt = new Date(startsLocal).toISOString();
      return apiCreateMatch(accessToken!, {
        startsAt,
        title,
        playersPerSide,
        type: MatchType.REGULAR,
        location: "Praia de Piatã",
        tactic: "4-3-3",
      });
    },
    onSuccess: () => {
      toast.success("Partida criada");
      setStartsLocal("");
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao criar partida",
      );
    },
  });

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Partidas
      </h1>
      <p className="mt-1 text-sm font-medium text-[var(--baba-ink)]/80">
        Sábados em Piatã — presença e convidados.
      </p>

      {isDiretoria && (
        <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
            Nova partida
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-bold">
              Título
              <input
                className="rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold">
              Data e hora
              <input
                type="datetime-local"
                className="rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
                value={startsLocal}
                onChange={(e) => setStartsLocal(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold">
              Jogadores por lado
              <input
                type="number"
                min={5}
                max={11}
                className="rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
                value={playersPerSide}
                onChange={(e) => setPlayersPerSide(Number(e.target.value))}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="mt-4 rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-60"
          >
            {createMutation.isPending ? "Criando…" : "Criar partida"}
          </button>
        </section>
      )}

      <ul className="mt-6 space-y-3">
        {(matchesQuery.data ?? []).map((match) => (
          <li key={match.id}>
            <Link
              href={`/partidas/${match.id}`}
              className="block rounded-xl border-2 border-[var(--baba-blue)]/15 bg-white p-4 transition hover:border-[var(--baba-blue)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-extrabold text-[var(--baba-blue)]">
                    {match.title || "Baba TJBA"}
                  </p>
                  <p className="text-sm font-semibold">
                    {formatStartsAt(match.startsAt)} · {match.location}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[var(--baba-ink)]/70">
                    {match.type} · {match.playersPerSide} de cada lado ·{" "}
                    {match.tactic}
                  </p>
                </div>
                <span className="rounded-md bg-[var(--baba-blue)] px-2 py-1 text-xs font-extrabold text-white">
                  {match.status}
                </span>
              </div>
            </Link>
          </li>
        ))}
        {(matchesQuery.data?.length ?? 0) === 0 && !matchesQuery.isLoading && (
          <li className="text-sm font-medium text-[var(--baba-ink)]/70">
            Nenhuma partida ainda.
          </li>
        )}
      </ul>
    </AppShell>
  );
}
