"use client";

import {
  AwardCategory,
  bestXiSlotLabel,
  positionFitLevel,
  type PlayerPosition,
} from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError, apiCastVote, apiMyVotes, apiUserDirectory } from "@/lib/api";

export const VOTER_ROLES = ["ASSOCIADO", "DIRETORIA", "GOLEIRO"];

export function BestXiVote({
  token,
  year,
  slots,
}: {
  token: string;
  year: number;
  slots: readonly string[];
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, string>>({});

  const myVotesQuery = useQuery({
    queryKey: ["my-votes", year],
    queryFn: () => apiMyVotes(token, year),
  });
  const directoryQuery = useQuery({
    queryKey: ["user-directory"],
    queryFn: () => apiUserDirectory(token),
  });

  const voteMutation = useMutation({
    mutationFn: ({ slot, nomineeUserId }: { slot: string; nomineeUserId: string }) =>
      apiCastVote(token, { category: AwardCategory.BEST_XI, nomineeUserId, slot }, year),
    onSuccess: async (_, { slot }) => {
      toast.success("Voto registrado");
      await queryClient.invalidateQueries({ queryKey: ["my-votes", year] });
      setDraft((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
    },
    onError: (e) => {
      toast.error(e instanceof ApiError ? e.message : "Falha ao votar");
      void queryClient.invalidateQueries({ queryKey: ["awards", year] });
    },
  });

  const saved: Record<string, string> = {};
  for (const vote of myVotesQuery.data ?? []) {
    if (vote.slot) saved[vote.slot] = vote.nomineeUserId;
  }
  const current = { ...saved, ...draft };
  const nominees = (directoryQuery.data ?? []).filter((u) => VOTER_ROLES.includes(u.role));

  return (
    <section className="space-y-4 rounded-xl border-2 border-baba-blue/20 bg-white p-4">
      <div>
        <h3 className="text-sm font-extrabold uppercase text-baba-blue">
          Vote no melhor onze
        </h3>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Escolha um jogador por posição no 4-3-3. Cada nome entra em só uma vaga.{" "}
          {Object.keys(saved).length} de {slots.length} votos registrados.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {slots.map((slot) => {
          const used = new Set(
            Object.entries(current)
              .filter(([other]) => other !== slot)
              .map(([, id]) => id),
          );
          const available = nominees.filter((u) => !used.has(u.id));
          const fitting = available.filter((u) => {
            const fit = positionFitLevel(slot, u.positions as PlayerPosition[]);
            return fit === "ideal" || fit === "ok" || u.id === current[slot];
          });
          const options = fitting.length ? fitting : available;
          const value = current[slot] ?? "";
          const isSaved = Boolean(value) && value === saved[slot];
          const id = `vote-${slot}`;
          return (
            <div key={slot} className="flex flex-col gap-1">
              <Label htmlFor={id} className="text-xs font-bold">
                {bestXiSlotLabel(slot)}
              </Label>
              <div className="flex gap-2">
                <Select
                  items={options.map((u) => ({ value: u.id, label: u.name }))}
                  value={value || null}
                  onValueChange={(next) => {
                    if (typeof next === "string") setDraft((p) => ({ ...p, [slot]: next }));
                  }}
                >
                  <SelectTrigger id={id} className="min-h-10 min-w-0 flex-1 font-semibold">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {options.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  className="min-h-10 w-20 font-extrabold"
                  aria-label={`${isSaved ? "Votado" : "Votar"}: ${bestXiSlotLabel(slot)}`}
                  disabled={!value || isSaved || voteMutation.isPending}
                  onClick={() => voteMutation.mutate({ slot, nomineeUserId: value })}
                >
                  {isSaved ? "Votado" : "Votar"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
