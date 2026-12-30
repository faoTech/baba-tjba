"use client";

import { MatchEventType, matchEventLabel, matchStatusLabel } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { MatchStepper } from "@/components/match-stepper";
import { useMatchStepGuard } from "@/hooks/use-match-step-guard";
import { buildMatchSteps } from "@/lib/match-steps";
import {
  canEditMatchScoreboard,
  isMatchClosed,
  isMatchFinalized,
  matchReadonlyMessage,
} from "@/lib/match-status";
import { BaviMatchup, ClubCrest, isBaviMatchup, teamName } from "@/components/bavi/bavi-teams";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
  apiCreateEvent,
  apiCloseMatch,
  apiDeleteEvent,
  apiFinishMatch,
  apiReopenMatch,
  apiCastMotmVote,
  apiGetLineup,
  apiGetMotm,
  apiGetScoreboard,
} from "@/lib/api";

export default function JogoPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();

  const [eventType, setEventType] = useState<string>(MatchEventType.GOAL);
  const [playerId, setPlayerId] = useState("");
  const [assistId, setAssistId] = useState("");
  const [minute, setMinute] = useState("");
  const [motmNominee, setMotmNominee] = useState("");
  const [reopenOpen, setReopenOpen] = useState(false);

  const scoreQuery = useQuery({
    queryKey: ["scoreboard", matchId],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiGetScoreboard(accessToken!, matchId),
    refetchInterval: 5000,
  });

  const lineupQuery = useQuery({
    queryKey: ["lineup", matchId],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiGetLineup(accessToken!, matchId),
  });

  const motmQuery = useQuery({
    queryKey: ["motm", matchId],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiGetMotm(accessToken!, matchId),
  });

  const lineupPlayers = useMemo(() => {
    const state = lineupQuery.data;
    if (!state) return [];
    return [...state.blue, ...state.yellow];
  }, [lineupQuery.data]);

  const eventTypeItems = useMemo(
    () => [
      { value: MatchEventType.GOAL, label: "Gol" },
      { value: MatchEventType.YELLOW_CARD, label: "Cartão amarelo" },
      { value: MatchEventType.RED_CARD, label: "Cartão vermelho" },
      { value: MatchEventType.BLUE_CARD, label: "Cartão azul" },
    ],
    [],
  );

  const playerItems = useMemo(
    () =>
      lineupPlayers.map((p) => ({
        value: p.attendanceId,
        label: `${p.displayName} (${teamName(p.team)})`,
      })),
    [lineupPlayers],
  );

  const assistItems = useMemo(
    () =>
      lineupPlayers
        .filter((p) => p.attendanceId !== playerId)
        .map((p) => ({
          value: p.attendanceId,
          label: `${p.displayName} (${teamName(p.team)})`,
        })),
    [lineupPlayers, playerId],
  );

  const motm = motmQuery.data;
  const motmNomineeItems = useMemo(
    () =>
      (motm?.candidates ?? [])
        .filter((candidate) => candidate.attendanceId !== motm?.myAttendanceId)
        .map((candidate) => ({
          value: candidate.attendanceId,
          label:
            candidate.kind === "GUEST"
              ? `${candidate.playerName} (convidado)`
              : candidate.playerName,
        })),
    [motm],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["scoreboard", matchId] });
    void queryClient.invalidateQueries({ queryKey: ["motm", matchId] });
    void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
    void queryClient.invalidateQueries({ queryKey: ["matches"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiCreateEvent(accessToken!, matchId, {
        type: eventType,
        attendanceId: playerId,
        relatedAttendanceId:
          eventType === MatchEventType.GOAL && assistId
            ? assistId
            : undefined,
        minute: minute ? Number(minute) : undefined,
      }),
    onSuccess: () => {
      toast.success("Evento registrado");
      setAssistId("");
      setMinute("");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao registrar"),
  });

  const deleteMutation = useMutation({
    mutationFn: (eventId: string) =>
      apiDeleteEvent(accessToken!, matchId, eventId),
    onSuccess: () => {
      toast.success("Evento removido");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao remover"),
  });

  const finishMutation = useMutation({
    mutationFn: () => apiFinishMatch(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Partida finalizada");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao finalizar"),
  });

  const closeMutation = useMutation({
    mutationFn: () => apiCloseMatch(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Partida encerrada");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao encerrar"),
  });

  const reopenMutation = useMutation({
    mutationFn: () => apiReopenMatch(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Partida reaberta para correção");
      setReopenOpen(false);
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao reabrir"),
  });

  const motmMutation = useMutation({
    mutationFn: () =>
      apiCastMotmVote(
        accessToken!,
        matchId,
        motmNominee || motm?.myVoteAttendanceId || "",
      ),
    onSuccess: () => {
      toast.success("Voto registrado");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao votar"),
  });

  const board = scoreQuery.data;
  const unlocked = useMatchStepGuard(matchId, board?.status, "jogo");

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  if (!board || !unlocked) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const isBavi = isBaviMatchup(board?.blueTeamColor, board?.yellowTeamColor);
  const steps = buildMatchSteps(matchId, board?.status, "jogo");
  const scoreboardEditable = canEditMatchScoreboard(board.status);
  const readonlyMessage = matchReadonlyMessage(board.status);
  const showMotmResults =
    isMatchFinalized(board.status) || isMatchClosed(board.status);

  return (
    <AppShell>
      <Link
        href={`/partidas/${matchId}`}
        className="inline-flex items-center gap-1 text-sm font-bold text-[var(--baba-blue)] underline-offset-2 hover:underline"
      >
        <ChevronLeft className="size-4" />
        Partida
      </Link>
      <div className="mt-3">
        <MatchStepper steps={steps} />
      </div>
      {readonlyMessage && (
        <p className="mt-3 rounded-lg bg-baba-yellow/25 px-3 py-2 text-sm font-semibold text-baba-blue-deep">
          {readonlyMessage}
        </p>
      )}

      {isBavi && board && (
        <BaviMatchup
          className="mt-4"
          left={{ club: board.blueTeamColor }}
          right={{ club: board.yellowTeamColor }}
          center={`${board.blueScore} × ${board.yellowScore}`}
          label={`${matchStatusLabel(board.status)} · Placar`}
        />
      )}
      <div className={isBavi ? "text-center text-white" : "mt-4 rounded-2xl bg-[var(--baba-blue)] p-6 text-center text-white shadow-lg"}>
        {!isBavi && (
        <>
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--baba-yellow)]">
          {board?.status ? matchStatusLabel(board.status) : "…"} · Placar
        </p>
        <div className="mt-3 flex items-center justify-center gap-6 font-[family-name:var(--font-display)] text-5xl font-extrabold">
          <div>
            <p className="text-sm font-bold text-white/80">
              {teamName(board?.blueTeamColor, "Azul")}
            </p>
            <p>{board?.blueScore ?? 0}</p>
          </div>
          <span className="text-3xl text-[var(--baba-yellow)]">×</span>
          <div>
            <p className="text-sm font-bold text-white/80">
              {teamName(board?.yellowTeamColor, "Amarelo")}
            </p>
            <p>{board?.yellowScore ?? 0}</p>
          </div>
        </div>
        </>
        )}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link
            href={`/partidas/${matchId}/escalacao`}
            className={`rounded-md px-3 py-2 text-xs font-bold ${isBavi ? "bg-baba-ink" : "bg-white/15"}`}

          >
            Escalação
          </Link>
          {isDiretoria && (board.status === "LIVE" || board.status === "PICKING") && (
            <button
              type="button"
              disabled={finishMutation.isPending}
              onClick={() => finishMutation.mutate()}
              className="rounded-md bg-[var(--baba-yellow)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
            >
              {finishMutation.isPending ? "Finalizando…" : "Finalizar partida"}
            </button>
          )}
          {isDiretoria && isMatchFinalized(board.status) && (
            <button
              type="button"
              disabled={closeMutation.isPending}
              onClick={() => closeMutation.mutate()}
              className="rounded-md bg-[var(--baba-yellow)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
            >
              {closeMutation.isPending ? "Encerrando…" : "Encerrar partida"}
            </button>
          )}
          {isDiretoria && isMatchClosed(board.status) && (
            <button
              type="button"
              onClick={() => setReopenOpen(true)}
              className="rounded-md bg-white/15 px-3 py-2 text-xs font-extrabold"
            >
              Reabrir partida
            </button>
          )}
        </div>
      </div>

      {isDiretoria && scoreboardEditable && (
        <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
            Lançar evento
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Select
              items={eventTypeItems}
              value={eventType}
              onValueChange={(value) => {
                if (typeof value === "string") setEventType(value);
              }}
            >
              <SelectTrigger className="min-h-10 w-full font-semibold">
                <SelectValue placeholder="Tipo de evento" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {eventTypeItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              type="number"
              placeholder="Minuto"
              className="rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
              value={minute}
              onChange={(e) => setMinute(e.target.value)}
            />
            <Select
              items={playerItems}
              value={playerId || null}
              onValueChange={(value) =>
                setPlayerId(typeof value === "string" ? value : "")
              }
            >
              <SelectTrigger className="min-h-10 w-full font-semibold sm:col-span-2">
                <SelectValue placeholder="Jogador" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {playerItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {eventType === MatchEventType.GOAL && (
              <Select
                items={assistItems}
                value={assistId || null}
                onValueChange={(value) =>
                  setAssistId(typeof value === "string" ? value : "")
                }
              >
                <SelectTrigger className="min-h-10 w-full font-semibold sm:col-span-2">
                  <SelectValue placeholder="Assistência (opcional)" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {assistItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <button
            type="button"
            disabled={!playerId || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="mt-3 cursor-pointer rounded-md bg-[var(--baba-blue)] px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
          >
            Registrar
          </button>
        </section>
      )}

      <section className="mt-6">
        <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
          Cronologia
        </h2>
        <ul className="mt-3 space-y-2">
          {(board?.events ?? [])
            .filter((e) => e.type !== MatchEventType.ASSIST)
            .map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold ring-1 ring-[var(--baba-blue)]/15"
              >
                <span>
                  {event.minute != null ? `${event.minute}' ` : ""}
                  <strong className="inline-flex items-center gap-1">
                    {event.type === MatchEventType.BLUE_CARD && (
                      <span
                        className="inline-block h-3 w-2 rounded-[2px] bg-[#1d4ed8]"
                        aria-hidden
                      />
                    )}
                    {event.type === MatchEventType.YELLOW_CARD && (
                      <span
                        className="inline-block h-3 w-2 rounded-[2px] bg-[#facc15]"
                        aria-hidden
                      />
                    )}
                    {event.type === MatchEventType.RED_CARD && (
                      <span
                        className="inline-block h-3 w-2 rounded-[2px] bg-[#dc2626]"
                        aria-hidden
                      />
                    )}
                    {matchEventLabel(event.type)}
                  </strong>{" "}
                  — {event.playerName}
                  {event.relatedPlayerName && event.type === "GOAL" && (
                    <span className="text-xs text-[var(--baba-ink)]/60">
                      {" "}
                      (assist. {event.relatedPlayerName})
                    </span>
                  )}
                  <span className="ml-2 inline-flex items-center gap-1 align-middle text-xs text-[var(--baba-ink)]/60">
                    <ClubCrest club={event.team} size={18} />
                    {teamName(event.team)}
                  </span>
                </span>
                {isDiretoria && scoreboardEditable && (
                  <button
                    type="button"
                    className="cursor-pointer text-xs font-bold text-red-700"
                    onClick={() => deleteMutation.mutate(event.id)}
                  >
                    Remover
                  </button>
                )}
              </li>
            ))}
          {(board?.events.length ?? 0) === 0 && (
            <li className="text-sm text-[var(--baba-ink)]/70">
              Nenhum evento ainda.
            </li>
          )}
        </ul>
      </section>

      <section className="mt-8 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
        <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
          Melhor em campo
        </h2>
        {!motm?.open && !showMotmResults && (
          <p className="mt-3 text-sm font-semibold text-[var(--baba-ink)]/70">
            A votação abre depois que a partida for finalizada.
          </p>
        )}
        {!motm?.open && showMotmResults && (
          <p className="mt-3 text-sm font-semibold text-[var(--baba-ink)]/70">
            A votação está encerrada. O resultado segue visível.
          </p>
        )}
        {motm?.open && motm.canVote && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Select
              items={motmNomineeItems}
              value={motmNominee || motm.myVoteAttendanceId || null}
              onValueChange={(value) =>
                setMotmNominee(typeof value === "string" ? value : "")
              }
            >
              <SelectTrigger className="min-h-10 w-full flex-1 font-semibold">
                <SelectValue placeholder="Escolha o melhor em campo" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {motmNomineeItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              disabled={
                !(motmNominee || motm.myVoteAttendanceId) ||
                motmMutation.isPending
              }
              onClick={() => motmMutation.mutate()}
              className="rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
            >
              {motm.myVoteAttendanceId ? "Trocar voto" : "Confirmar voto"}
            </button>
          </div>
        )}
        {motm?.open && motm.canVote && (
          <p className="mt-3 text-sm font-semibold text-[var(--baba-ink)]/70">
            Só quem está na lista de presença pode votar.
          </p>
        )}
        {motm?.open && !motm.canVote && (
          <p className="mt-3 text-sm font-semibold text-[var(--baba-ink)]/70">
            Só quem está na lista de presença pode votar. Convidado sem login
            não vota.
          </p>
        )}
        {showMotmResults &&
          motm &&
          (!motm.open || !motm.canVote || Boolean(motm.myVoteAttendanceId)) && (
          <div className="mt-4">
            {motm.winners.length > 0 && (
              <p className="text-sm font-extrabold text-[var(--baba-blue)]">
                {motm.winners.length > 1 ? "Eleitos: " : "Eleito: "}
                {motm.winners.map((winner) => winner.playerName).join(", ")}
              </p>
            )}
            <ul className="mt-3 space-y-1">
              {motm.candidates.map((candidate) => (
                <li
                  key={candidate.attendanceId}
                  className="flex justify-between text-sm font-semibold"
                >
                  <span>
                    {candidate.playerName}
                    {candidate.kind === "GUEST" && (
                      <span className="ml-1 text-xs text-[var(--baba-ink)]/50">
                        (convidado)
                      </span>
                    )}
                  </span>
                  <span className="font-extrabold text-[var(--baba-blue)]">
                    {candidate.votes} {candidate.votes === 1 ? "voto" : "votos"}
                  </span>
                </li>
              ))}
              {motm.totalVotes === 0 && (
                <li className="text-sm text-[var(--baba-ink)]/70">
                  Nenhum voto ainda.
                </li>
              )}
            </ul>
          </div>
        )}
      </section>

      <Sheet open={reopenOpen} onOpenChange={setReopenOpen}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Reabrir partida?</SheetTitle>
            <SheetDescription>
              A partida volta para Finalizada. A súmula e a votação voltam a
              poder ser corrigidas. Nenhum aviso novo é enviado.
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className="flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 cursor-pointer font-extrabold"
              disabled={reopenMutation.isPending}
              onClick={() => setReopenOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1 cursor-pointer font-extrabold"
              disabled={reopenMutation.isPending}
              onClick={() => reopenMutation.mutate()}
            >
              {reopenMutation.isPending ? "Reabrindo…" : "Reabrir"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
