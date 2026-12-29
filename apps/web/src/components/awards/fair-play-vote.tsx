"use client";

import { AwardCategory } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError, apiCastVote, apiMyVotes, type FairPlayCandidate } from "@/lib/api";

export function FairPlayVote({
  token,
  year,
  candidates,
}: {
  token: string;
  year: number;
  candidates: FairPlayCandidate[];
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string | null>(null);
  const myVotesQuery = useQuery({
    queryKey: ["my-votes", year],
    queryFn: () => apiMyVotes(token, year),
  });

  const voteMutation = useMutation({
    mutationFn: (nomineeUserId: string) =>
      apiCastVote(token, { category: AwardCategory.FAIR_PLAY, nomineeUserId }, year),
    onSuccess: async () => {
      toast.success("Voto registrado");
      await queryClient.invalidateQueries({ queryKey: ["my-votes", year] });
      setDraft(null);
    },
    onError: (e) => {
      toast.error(e instanceof ApiError ? e.message : "Falha ao votar");
      void queryClient.invalidateQueries({ queryKey: ["awards", year] });
    },
  });

  const saved = myVotesQuery.data?.find((v) => v.category === AwardCategory.FAIR_PLAY)
    ?.nomineeUserId;
  const chosen = draft ?? saved ?? "";
  const value = candidates.some((c) => c.userId === chosen) ? chosen : "";
  const isSaved = Boolean(value) && value === saved;
  const cards = candidates[0]?.cards ?? 0;
  const items = candidates.map((c) => ({
    value: c.userId,
    label: `${c.name} · ${c.matches} ${c.matches === 1 ? "jogo" : "jogos"}`,
  }));

  return (
    <section className="space-y-3 rounded-xl border-2 border-baba-blue/20 bg-white p-4">
      <div>
        <h3 id="fair-play-title" className="text-sm font-extrabold uppercase text-baba-blue">
          Troféu Fair Play
        </h3>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Vote em quem teve a melhor atitude esportiva e coletiva.
          {candidates.length > 0 &&
            ` Concorrem os jogadores com menos cartões no ano (${cards} ${cards === 1 ? "cartão" : "cartões"}).`}
        </p>
      </div>
      {candidates.length === 0 ? (
        <p className="text-sm font-semibold text-muted-foreground">
          Ainda não há jogadores escalados em partidas encerradas nesta temporada.
        </p>
      ) : (
        <div className="flex gap-2 sm:max-w-md">
          <Select
            items={items}
            value={value || null}
            onValueChange={(next) => {
              if (typeof next === "string") setDraft(next);
            }}
          >
            <SelectTrigger
              id="vote-fair-play"
              aria-labelledby="fair-play-title"
              className="min-h-10 min-w-0 flex-1 font-semibold"
            >
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            className="min-h-10 w-20 font-extrabold"
            aria-label={`${isSaved ? "Votado" : "Votar"}: Fair Play`}
            disabled={!value || isSaved || voteMutation.isPending}
            onClick={() => voteMutation.mutate(value)}
          >
            {isSaved ? "Votado" : "Votar"}
          </Button>
        </div>
      )}
    </section>
  );
}
