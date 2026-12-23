"use client";

import {
  AwardCategory,
  BEST_XI_SLOTS,
  bestXiSlotLabel,
  positionFitLevel,
  votingStatusLabel,
  type PlayerPosition,
} from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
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
  BEST_XI: "Melhor onze",
  TOP_SCORER: "Artilharia",
  TOP_ASSIST: "Assistências",
};

type DirectoryUser = {
  id: string;
  name: string;
  role: string;
  positions: string[];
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
  const [xiVotes, setXiVotes] = useState<Record<string, string>>({});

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
    const nextXi: Record<string, string> = {};
    for (const vote of votes) {
      if (vote.category === AwardCategory.BEST_XI && vote.slot) {
        nextXi[vote.slot] = vote.nomineeUserId;
      }
    }
    setXiVotes(nextXi);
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
    mutationFn: (payload: {
      category: string;
      nomineeUserId: string;
      slot?: string;
    }) => apiCastVote(accessToken!, payload, year),
    onSuccess: () => {
      toast.success("Voto registrado");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao votar"),
  });

  const nominees = useMemo(
    () =>
      (directoryQuery.data ?? []).filter((u) =>
        ["ASSOCIADO", "DIRETORIA", "GOLEIRO"].includes(u.role),
      ),
    [directoryQuery.data],
  );

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const session = sessionQuery.data;
  const status = session?.session.status ?? "DRAFT";
  const xiSlots = session?.xiSlots?.length ? session.xiSlots : [...BEST_XI_SLOTS];

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Melhores do Ano {year}
      </h1>
      <p className="mt-1 text-sm font-medium">
        Status da votação: <strong>{votingStatusLabel(status)}</strong>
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
        <>
          <section className="mt-6 space-y-4 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
            <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
              Seu voto
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <NomineeVoteField
                label="Melhor jogador"
                nominees={nominees}
                value={nomineePlayer}
                onChange={setNomineePlayer}
                buttonLabel="Votar jogador"
                buttonClassName="mt-1 rounded-md bg-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                onVote={() =>
                  voteMutation.mutate({
                    category: AwardCategory.BEST_PLAYER,
                    nomineeUserId: nomineePlayer,
                  })
                }
              />
              <NomineeVoteField
                label="Melhor capitão"
                nominees={nominees}
                value={nomineeCaptain}
                onChange={setNomineeCaptain}
                buttonLabel="Votar capitão"
                buttonClassName="mt-1 rounded-md bg-[var(--baba-yellow)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
                onVote={() =>
                  voteMutation.mutate({
                    category: AwardCategory.BEST_CAPTAIN,
                    nomineeUserId: nomineeCaptain,
                  })
                }
              />
            </div>
          </section>

          <section className="mt-6 space-y-4 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
            <div>
              <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
                Melhor onze
              </h2>
              <p className="mt-1 text-xs font-medium text-[var(--baba-ink)]/70">
                Vote em um jogador por posição no 4-3-3. Cada nome entra em só
                uma vaga.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {xiSlots.map((slot) => {
                const usedElsewhere = new Set(
                  Object.entries(xiVotes)
                    .filter(([otherSlot]) => otherSlot !== slot)
                    .map(([, userId]) => userId),
                );
                const slotNominees = nomineesForSlot(
                  nominees,
                  slot,
                  usedElsewhere,
                );
                const value = xiVotes[slot] ?? "";
                return (
                  <NomineeVoteField
                    key={slot}
                    label={bestXiSlotLabel(slot)}
                    nominees={slotNominees}
                    value={value}
                    onChange={(next) =>
                      setXiVotes((prev) => ({ ...prev, [slot]: next }))
                    }
                    buttonLabel="Votar posição"
                    buttonClassName="mt-1 rounded-md bg-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                    onVote={() =>
                      voteMutation.mutate({
                        category: AwardCategory.BEST_XI,
                        nomineeUserId: value,
                        slot,
                      })
                    }
                  />
                );
              })}
            </div>
          </section>
        </>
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
                <strong>
                  {a.category === AwardCategory.BEST_XI && a.slot
                    ? `Melhor onze · ${bestXiSlotLabel(a.slot)}`
                    : (CATEGORY_LABEL[a.category] ?? a.category)}
                </strong>{" "}
                — {a.userName}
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

function nomineesForSlot(
  nominees: DirectoryUser[],
  slot: string,
  usedElsewhere: Set<string>,
): DirectoryUser[] {
  const available = nominees.filter((u) => !usedElsewhere.has(u.id));
  const fitting = available.filter((u) => {
    const fit = positionFitLevel(slot, u.positions as PlayerPosition[]);
    return fit === "ideal" || fit === "ok";
  });
  return fitting.length > 0 ? fitting : available;
}

function NomineeVoteField({
  label,
  nominees,
  value,
  onChange,
  buttonLabel,
  buttonClassName,
  onVote,
}: {
  label: string;
  nominees: Array<{ id: string; name: string }>;
  value: string;
  onChange: (value: string) => void;
  buttonLabel: string;
  buttonClassName: string;
  onVote: () => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-bold">
      {label}
      <Select
        items={nominees.map((u) => ({ value: u.id, label: u.name }))}
        value={value || null}
        onValueChange={(next) =>
          onChange(typeof next === "string" ? next : "")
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
        disabled={!value}
        onClick={onVote}
        className={buttonClassName}
      >
        {buttonLabel}
      </button>
    </label>
  );
}
