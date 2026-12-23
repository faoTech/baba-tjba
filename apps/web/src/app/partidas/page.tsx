"use client";

import { MatchType, matchStatusLabel } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const [matchType, setMatchType] = useState<MatchType>(MatchType.REGULAR);
  const year = new Date().getFullYear();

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
        type: matchType,
        location: "Praia de Piatã",
        tactic: "4-3-3",
      });
    },
    onSuccess: () => {
      toast.success(
        matchType === MatchType.BAVI ? "BaVi criado" : "Partida criada",
      );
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
    return <LoadingScreen variant="plain" />;
  }

  const matches = matchesQuery.data ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Partidas"
        description="Sábados em Piatã — presença e convidados."
      />

      {isDiretoria && (
        <Card className="mt-6 border-2 border-baba-blue/20">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
              Nova partida
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-type" className="text-xs font-bold">
                Tipo
              </Label>
              <select
                id="match-type"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-semibold"
                value={matchType}
                onChange={(event) => {
                  const next = event.target.value as MatchType;
                  setMatchType(next);
                  if (next === MatchType.BAVI && title === "Baba TJBA") {
                    setTitle(`BaVi ${year}`);
                  }
                  if (next === MatchType.REGULAR && title === `BaVi ${year}`) {
                    setTitle("Baba TJBA");
                  }
                }}
              >
                <option value={MatchType.REGULAR}>Baba</option>
                <option value={MatchType.BAVI}>BaVi</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-title" className="text-xs font-bold">
                Título
              </Label>
              <Input
                id="match-title"
                className="min-h-10 font-semibold"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-starts" className="text-xs font-bold">
                Data e hora
              </Label>
              <Input
                id="match-starts"
                type="datetime-local"
                className="min-h-10 font-semibold"
                value={startsLocal}
                onChange={(e) => setStartsLocal(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-players" className="text-xs font-bold">
                Jogadores por lado
              </Label>
              <Input
                id="match-players"
                type="number"
                min={5}
                max={11}
                className="min-h-10 font-semibold"
                value={playersPerSide}
                onChange={(e) => setPlayersPerSide(Number(e.target.value))}
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <Button
                type="button"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
              >
                {createMutation.isPending
                  ? "Criando…"
                  : matchType === MatchType.BAVI
                    ? "Criar BaVi"
                    : "Criar partida"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <ul className="mt-6 space-y-3">
        {matches.map((match) => (
          <li key={match.id}>
            <Link href={`/partidas/${match.id}`} className="block">
              <Card className="border-2 border-baba-blue/15 transition hover:border-baba-blue">
                <CardContent className="flex flex-wrap items-start justify-between gap-2 pt-4">
                  <div>
                    <p className="font-extrabold text-baba-blue">
                      {match.title || "Baba TJBA"}
                    </p>
                    <p className="text-sm font-semibold">
                      {formatStartsAt(match.startsAt)} · {match.location}
                    </p>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">
                      {match.type === MatchType.BAVI ? "BaVi" : "Baba"} ·{" "}
                      {match.playersPerSide} de cada lado · {match.tactic}
                    </p>
                  </div>
                  <Badge className="bg-baba-blue font-extrabold text-white">
                    {matchStatusLabel(match.status)}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      {matches.length === 0 && !matchesQuery.isLoading && (
        <EmptyState
          className="mt-6"
          title="Nenhuma partida ainda"
          description="Quando a diretoria criar um baba, ele aparece aqui."
        />
      )}
    </AppShell>
  );
}