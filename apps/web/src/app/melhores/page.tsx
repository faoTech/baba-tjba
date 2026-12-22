"use client";

import { AwardCategory } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiAwardsClose,
  apiAwardsOpen,
  apiAwardsPublish,
  apiAwardsSession,
  apiCastVote,
  apiMyVotes,
  apiUserDirectory,
} from "@/lib/api";

const CATEGORY_LABEL: Record<string, string> = {
  BEST_PLAYER: "Melhor jogador",
  BEST_CAPTAIN: "Melhor capitão",
  TOP_SCORER: "Artilharia",
  TOP_ASSIST: "Assistências",
};

export default function MelhoresPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const canVote =
    !!user && ["ASSOCIADO", "DIRETORIA", "GOLEIRO"].includes(user.role);
  const year = new Date().getFullYear();
  const queryClient = useQueryClient();

  const [nomineePlayer, setNomineePlayer] = useState("");
  const [nomineeCaptain, setNomineeCaptain] = useState("");

  const sessionQuery = useQuery({
    queryKey: ["awards", year],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiAwardsSession(accessToken!, year),
  });

  const myVotesQuery = useQuery({
    queryKey: ["my-votes", year],
    enabled: ready && Boolean(accessToken) && canVote,
    queryFn: () => apiMyVotes(accessToken!, year),
  });

  const directoryQuery = useQuery({
    queryKey: ["user-directory"],
    enabled: ready && Boolean(accessToken) && canVote,
    queryFn: () => apiUserDirectory(accessToken!),
  });

  useEffect(() => {
    const votes = myVotesQuery.data ?? [];
    const player = votes.find((v) => v.category === AwardCategory.BEST_PLAYER);
    const captain = votes.find(
      (v) => v.category === AwardCategory.BEST_CAPTAIN,
    );
    if (player) setNomineePlayer(player.nomineeUserId);
    if (captain) setNomineeCaptain(captain.nomineeUserId);
  }, [myVotesQuery.data]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["awards", year] });
    void queryClient.invalidateQueries({ queryKey: ["my-votes", year] });
  };

  const openMutation = useMutation({
    mutationFn: () => apiAwardsOpen(accessToken!, year),
    onSuccess: () => {
      toast.success("Votação aberta");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha"),
  });

  const closeMutation = useMutation({
    mutationFn: () => apiAwardsClose(accessToken!, year),
    onSuccess: () => {
      toast.success("Votação fechada");
      invalidate();
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => apiAwardsPublish(accessToken!, year),
    onSuccess: () => {
      toast.success("Prêmios publicados");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao publicar"),
  });

  const voteMutation = useMutation({
    mutationFn: (payload: { category: string; nomineeUserId: string }) =>
      apiCastVote(accessToken!, payload, year),
    onSuccess: () => {
      toast.success("Voto registrado");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao votar"),
  });

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const session = sessionQuery.data;
  const status = session?.session.status ?? "DRAFT";
  const nominees = (directoryQuery.data ?? []).filter((u) =>
    ["ASSOCIADO", "DIRETORIA", "GOLEIRO"].includes(u.role),
  );

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Melhores do Ano {year}
      </h1>
      <p className="mt-1 text-sm font-medium">
        Status da votação: <strong>{status}</strong>
      </p>

      {isDiretoria && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openMutation.mutate()}
            className="rounded-md bg-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-white"
          >
            Abrir votação
          </button>
          <button
            type="button"
            onClick={() => closeMutation.mutate()}
            className="rounded-md border-2 border-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue)]"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => publishMutation.mutate()}
            className="rounded-md bg-[var(--baba-yellow)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)]"
          >
            Publicar prêmios
          </button>
        </div>
      )}

      {canVote && status === "OPEN" && (
        <section className="mt-6 space-y-4 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
            Seu voto
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-bold">
              Melhor jogador
              <Select
                items={nominees.map((u) => ({ value: u.id, label: u.name }))}
                value={nomineePlayer || null}
                onValueChange={(value) =>
                  setNomineePlayer(typeof value === "string" ? value : "")
                }
              >
                <SelectTrigger className="min-h-10 w-full font-semibold">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {nominees.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                disabled={!nomineePlayer}
                onClick={() =>
                  voteMutation.mutate({
                    category: AwardCategory.BEST_PLAYER,
                    nomineeUserId: nomineePlayer,
                  })
                }
                className="mt-1 rounded-md bg-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-white disabled:opacity-50"
              >
                Votar jogador
              </button>
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold">
              Melhor capitão
              <Select
                items={nominees.map((u) => ({ value: u.id, label: u.name }))}
                value={nomineeCaptain || null}
                onValueChange={(value) =>
                  setNomineeCaptain(typeof value === "string" ? value : "")
                }
              >
                <SelectTrigger className="min-h-10 w-full font-semibold">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {nominees.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                disabled={!nomineeCaptain}
                onClick={() =>
                  voteMutation.mutate({
                    category: AwardCategory.BEST_CAPTAIN,
                    nomineeUserId: nomineeCaptain,
                  })
                }
                className="mt-1 rounded-md bg-[var(--baba-yellow)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
              >
                Votar capitão
              </button>
            </label>
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
          Premiados
        </h2>
        <ul className="mt-3 space-y-2">
          {(session?.awards ?? []).map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-3 text-sm font-semibold ring-1 ring-[var(--baba-blue)]/15"
            >
              <span>
                <strong>{CATEGORY_LABEL[a.category] ?? a.category}</strong> —{" "}
                {a.userName}
              </span>
              <span className="text-xs text-[var(--baba-ink)]/60">
                {a.source === "VOTE"
                  ? `${a.votesCount} votos`
                  : `stats: ${a.statsValue}`}
              </span>
            </li>
          ))}
          {(session?.awards.length ?? 0) === 0 && (
            <li className="text-sm text-[var(--baba-ink)]/70">
              Ainda não publicados. DIRETORIA: feche a votação e publique.
            </li>
          )}
        </ul>
      </section>
    </AppShell>
  );
}
