"use client";

import { AwardCategory, BEST_XI_SLOTS, VotingStatus } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { AwardCard, AwardList, leaderValue, leaders } from "@/components/awards/award-list";
import { BestXiVote, VOTER_ROLES } from "@/components/awards/best-xi-vote";
import { FairPlayVote } from "@/components/awards/fair-play-vote";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  apiAwardsClose,
  apiAwardsHistory,
  apiAwardsOpen,
  apiAwardsPublish,
  apiAwardsSession,
  type RankingsOverview,
} from "@/lib/api";

const ACTIONS = {
  open: { run: apiAwardsOpen, done: "Votação aberta" },
  close: { run: apiAwardsClose, done: "Votação fechada" },
  publish: { run: apiAwardsPublish, done: "Prêmios publicados" },
};

const heading = "text-sm font-extrabold uppercase tracking-wide text-baba-blue";

export function AwardsPanel({
  token,
  year,
  role,
  rankings,
}: {
  token: string;
  year: number;
  role: string;
  rankings?: RankingsOverview;
}) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const isDiretoria = role === "DIRETORIA";
  const canVote = VOTER_ROLES.includes(role);

  const sessionQuery = useQuery({
    queryKey: ["awards", year],
    queryFn: () => apiAwardsSession(token, year),
  });
  const historyQuery = useQuery({
    queryKey: ["awards-history"],
    queryFn: () => apiAwardsHistory(token),
  });

  const action = useMutation({
    mutationFn: (key: keyof typeof ACTIONS): Promise<unknown> => ACTIONS[key].run(token, year),
    onSuccess: async (_, key) => {
      toast.success(ACTIONS[key].done);
      setConfirming(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["awards", year] }),
        queryClient.invalidateQueries({ queryKey: ["awards-history"] }),
      ]);
    },
    onError: (e) => {
      toast.error(e instanceof ApiError ? e.message : "Não foi possível concluir a ação");
      void queryClient.invalidateQueries({ queryKey: ["awards", year] });
    },
  });

  if (sessionQuery.isLoading) {
    return <p className="mt-6 text-sm font-semibold">Carregando premiação…</p>;
  }
  if (!sessionQuery.data) {
    return (
      <EmptyState
        className="mt-6"
        title="Não foi possível carregar a premiação"
        description="Tente novamente em instantes."
      />
    );
  }

  const { session, awards, xiSlots, fairPlayCandidates } = sessionQuery.data;
  const { status, published } = session;
  const isOpen = !published && status === VotingStatus.OPEN;
  const isClosed = !published && status === VotingStatus.CLOSED;
  const isDraft = !published && status === VotingStatus.DRAFT;
  const previous = (historyQuery.data ?? []).filter((e) => e.year < year);

  const badge = published
    ? "Publicado"
    : isOpen
      ? "Votação aberta"
      : isClosed
        ? "Em apuração"
        : "Votação fechada";
  const message = isDraft
    ? "A votação do Fair Play e do melhor onze começa quando a diretoria abrir."
    : isClosed
      ? "A votação foi encerrada e o resultado está sendo apurado."
      : isOpen && !canVote
        ? "A votação do Fair Play e do melhor onze está aberta para os jogadores."
        : null;

  const preview = [
    { category: AwardCategory.BEST_PLAYER, rows: leaders(rankings?.motm), empty: "Ninguém eleito melhor em campo ainda" },
    { category: AwardCategory.BEST_CAPTAIN, rows: leaders(rankings?.captains), empty: "Nenhuma vitória de capitão ainda" },
    { category: AwardCategory.TOP_SCORER, rows: leaders(rankings?.goals), empty: "Nenhum gol marcado ainda" },
    { category: AwardCategory.TOP_ASSIST, rows: leaders(rankings?.assists), empty: "Nenhuma assistência ainda" },
  ];

  return (
    <div className="mt-6 space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
            Melhores do Ano {year}
          </h2>
          <Badge className={`font-extrabold ${isOpen ? "bg-emerald-600 text-white" : "bg-secondary text-baba-blue-deep"}`}>
            {badge}
          </Badge>
        </div>

        {message && <p className="text-sm font-medium text-muted-foreground">{message}</p>}

        {isDiretoria && !published && (
          <div className="flex flex-wrap items-center gap-2">
            {confirming ? (
              <div className="w-full rounded-xl border-2 border-baba-yellow bg-white p-3">
                <p className="text-sm font-semibold">
                  Publicar os prêmios de {year}? A votação será encerrada e o resultado não poderá ser alterado.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    className="min-h-10 bg-baba-yellow px-4 font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
                    disabled={action.isPending}
                    onClick={() => action.mutate("publish")}
                  >
                    Confirmar publicação
                  </Button>
                  <Button variant="outline" className="min-h-10 px-4 font-bold" disabled={action.isPending} onClick={() => setConfirming(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {!isOpen && (
                  <Button className="min-h-10 px-4 font-extrabold" disabled={action.isPending} onClick={() => action.mutate("open")}>
                    {isClosed ? "Reabrir votação" : "Abrir votação"}
                  </Button>
                )}
                {isOpen && (
                  <Button variant="outline" className="min-h-10 border-baba-blue px-4 font-extrabold text-baba-blue" disabled={action.isPending} onClick={() => action.mutate("close")}>
                    Fechar votação
                  </Button>
                )}
                {!isDraft && (
                  <Button className="min-h-10 bg-baba-yellow px-4 font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90" disabled={action.isPending} onClick={() => setConfirming(true)}>
                    Publicar prêmios
                  </Button>
                )}
              </>
            )}
          </div>
        )}

        {published ? (
          <AwardList awards={awards} />
        ) : (
          <div>
            <h3 className={`${heading} mb-2`}>Prévia pelos números do ano</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {preview.map(({ category, rows, empty }) => (
                <AwardCard
                  key={category}
                  category={category}
                  names={rows.map((r) => r.name)}
                  detail={rows.length ? leaderValue(category, rows[0].value) : empty}
                />
              ))}
            </div>
          </div>
        )}

        {isOpen && canVote && (
          <>
            <FairPlayVote token={token} year={year} candidates={fairPlayCandidates ?? []} />
            <BestXiVote token={token} year={year} slots={xiSlots.length ? xiSlots : BEST_XI_SLOTS} />
          </>
        )}
      </section>

      <section>
        <h2 className={`${heading} mb-3`}>Edições anteriores</h2>
        {historyQuery.isLoading ? (
          <p className="text-sm font-semibold">Carregando histórico…</p>
        ) : historyQuery.isError ? (
          <p className="text-sm font-semibold">Não foi possível carregar o histórico.</p>
        ) : previous.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-baba-blue/15 px-4 py-5 text-center text-sm font-semibold text-muted-foreground">
            As edições publicadas de anos anteriores aparecem aqui.
          </p>
        ) : (
          <div className="space-y-6">
            {previous.map((edition) => (
              <article key={edition.year}>
                <h3 className="mb-2 font-[family-name:var(--font-display)] text-xl font-extrabold text-baba-blue">
                  {edition.year}
                </h3>
                <AwardList awards={edition.awards} collapsible />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
