"use client";

import {
  AVAILABLE_TACTICS,
  captainSlotForTactic,
  DEFAULT_TACTIC,
  PlayerPosition,
  POSITION_LABELS_PT,
  positionFitLevel,
  slotToPlayerPositions,
  slotsForTactic,
  starterSlotsCount,
  TeamColor,
} from "@baba-tjba/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { ClubCrest, baviClub, teamName, teamTitle } from "@/components/bavi/bavi-teams";
import { EmptyState } from "@/components/empty-state";
import { FitBadge } from "@/components/fit-badge";
import { LoadingScreen } from "@/components/loading-screen";
import { MatchBackLink } from "@/components/match-back-link";
import { MatchStepper } from "@/components/match-stepper";
import { useMatchStepGuard } from "@/hooks/use-match-step-guard";
import { buildMatchSteps } from "@/lib/match-steps";
import { matchReadonlyMessage } from "@/lib/match-status";
import { DualPitchBoard, PitchBoard } from "@/components/pitch-board";
import { playerPitchLabel } from "@/lib/player-label";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMatchRealtime } from "@/hooks/use-match-realtime";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  apiConfirmTeamLineup,
  apiConfirmTeamTactic,
  apiGetLineup,
  apiGoLive,
  apiPreviewTeamTactic,
  apiReopenTeamLineup,
  type LineupState,
} from "@/lib/api";

const TACTIC_ITEMS = AVAILABLE_TACTICS.map((t) => ({ value: t as string, label: t }));

const PHASE_LABELS: Record<LineupState["phase"], string> = {
  TACTICS: "Escolha da tática",
  DRAFT: "Escolha dos jogadores",
  READY: "Times completos",
};

function bestCaptainSlot(tactic: string, positions: string[]) {
  const rank = { ideal: 0, ok: 1, unknown: 2, mismatch: 3 } as const;
  const fallback = captainSlotForTactic(tactic);
  return (
    [...slotsForTactic(tactic)]
      .map((slot, index) => {
        const preferred = slotToPlayerPositions(slot);
        const primaryFirst =
          positions[0] && preferred[0] === positions[0] ? 0 : 1;
        return {
          slot,
          score:
            rank[positionFitLevel(slot, positions as PlayerPosition[])] * 1000 +
            primaryFirst * 100 +
            (slot === fallback ? 0 : index + 1),
        };
      })
      .sort((a, b) => a.score - b.score)[0]?.slot ?? fallback
  );
}

export default function EscalacaoPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const [state, setState] = useState<LineupState | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [baviDraftSide, setBaviDraftSide] = useState<"blue" | "yellow">("blue");

  useEffect(() => {
    if (!state?.isBavi || user?.role !== "DIRETORIA") return;
    if (
      baviDraftSide === "blue" &&
      state.blueLineupConfirmed &&
      !state.yellowLineupConfirmed
    ) {
      setBaviDraftSide("yellow");
    }
    if (
      baviDraftSide === "yellow" &&
      state.yellowLineupConfirmed &&
      !state.blueLineupConfirmed
    ) {
      setBaviDraftSide("blue");
    }
  }, [state, user?.role, baviDraftSide]);

  const isDiretoria = user?.role === "DIRETORIA";
  const base = `/partidas/${matchId}`;
  const unlocked = useMatchStepGuard(matchId, state?.status, "bate");

  const isBlueCaptain = Boolean(user?.id && state?.blueCaptainId === user.id);
  const isYellowCaptain = Boolean(
    user?.id && state?.yellowCaptainId === user.id,
  );
  const isCaptainOnly = Boolean(
    !isDiretoria && (isBlueCaptain || isYellowCaptain),
  );
  const myTeamColor = isBlueCaptain
    ? state?.blueTeamColor
    : isYellowCaptain
      ? state?.yellowTeamColor
      : null;

  const applyState = useCallback((next: LineupState) => {
    setState(next);
    setSelectedSlot(null);
  }, []);

  const socket = useMatchRealtime(
    matchId,
    ready && Boolean(accessToken),
    applyState,
  );

  useEffect(() => {
    if (!socket) return;
    const onError = (payload: { message?: string }) => {
      const message = payload?.message ?? "Erro no bate de times";
      if (message === "Token inválido" || message === "Token JWT obrigatório") {
        return;
      }
      toast.error(message);
    };
    socket.on("error", onError);
    return () => {
      socket.off("error", onError);
    };
  }, [socket]);

  useEffect(() => {
    if (!ready || !accessToken || !matchId) return;
    let active = true;
    (async () => {
      try {
        const initial = await apiGetLineup(accessToken, matchId);
        if (!active) return;
        applyState(initial);
      } catch {
        toast.error("Não foi possível carregar a escalação");
      }
    })();
    return () => {
      active = false;
    };
  }, [ready, accessToken, matchId, applyState]);

  const canConfirmTactic = useCallback(
    (teamColor: string) => {
      if (!state || !user) return false;
      if (isDiretoria) return true;
      if (teamColor === state.blueTeamColor && isBlueCaptain) return true;
      if (teamColor === state.yellowTeamColor && isYellowCaptain) return true;
      return false;
    },
    [state, user, isDiretoria, isBlueCaptain, isYellowCaptain],
  );

  const isSpectator = Boolean(state && !isDiretoria && !isCaptainOnly);

  const teamConfirmed = (teamColor: string) => {
    if (!state) return false;
    return teamColor === state.blueTeamColor
      ? Boolean(state.blueLineupConfirmed)
      : Boolean(state.yellowLineupConfirmed);
  };

  const teamStartersReady = (teamColor: string) => {
    if (!state) return false;
    const onBlue = teamColor === state.blueTeamColor;
    const players = onBlue ? state.blue : state.yellow;
    const tactic = onBlue ? state.blueTactic : state.yellowTactic;
    return players.filter((p) => p.slot).length >= starterSlotsCount(tactic);
  };

  const teamRosterComplete = (teamColor: string) => {
    if (!state || !teamStartersReady(teamColor)) return false;
    const remaining = state.isBavi
      ? state.available.filter(
          (row) => row.userRole === "GOLEIRO" || row.allowedTeam === teamColor,
        )
      : state.available;
    return remaining.length === 0;
  };

  const canDraftPick = useMemo(() => {
    if (!state || state.status !== "PICKING") return false;
    if (state.phase !== "DRAFT" && state.phase !== "READY") return false;
    if (isDiretoria) {
      if (state.isBavi) {
        const team =
          baviDraftSide === "blue" ? state.blueTeamColor : state.yellowTeamColor;
        const confirmed =
          team === state.blueTeamColor
            ? Boolean(state.blueLineupConfirmed)
            : Boolean(state.yellowLineupConfirmed);
        return !confirmed;
      }
      const turnConfirmed =
        state.currentTurn === state.blueTeamColor
          ? Boolean(state.blueLineupConfirmed)
          : Boolean(state.yellowLineupConfirmed);
      return !turnConfirmed;
    }
    if (state.isBavi) {
      if (isBlueCaptain) return !state.blueLineupConfirmed;
      if (isYellowCaptain) return !state.yellowLineupConfirmed;
      return false;
    }
    if (
      state.currentTurn === state.blueTeamColor &&
      isBlueCaptain &&
      !state.blueLineupConfirmed
    ) {
      return true;
    }
    if (
      state.currentTurn === state.yellowTeamColor &&
      isYellowCaptain &&
      !state.yellowLineupConfirmed
    ) {
      return true;
    }
    return false;
  }, [
    state,
    isDiretoria,
    isBlueCaptain,
    isYellowCaptain,
    baviDraftSide,
  ]);

  async function confirmTactic(team: string, tactic: string) {
    if (!accessToken) return;
    try {
      const next = await apiConfirmTeamTactic(accessToken, matchId, {
        team,
        tactic,
      });
      applyState(next);
      toast.success("Tática confirmada");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao confirmar tática");
    }
  }

  async function previewTactic(team: string, tactic: string) {
    if (!accessToken) return;
    try {
      const next = await apiPreviewTeamTactic(accessToken, matchId, {
        team,
        tactic,
      });
      applyState(next);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Falha ao atualizar tática",
      );
    }
  }

  function pickTeamColor() {
    if (!state) return TeamColor.BLUE;
    if (state.isBavi) {
      if (isCaptainOnly && myTeamColor) return myTeamColor;
      return baviDraftSide === "blue" ? state.blueTeamColor : state.yellowTeamColor;
    }
    if (isCaptainOnly && myTeamColor) return myTeamColor;
    return state.currentTurn;
  }

  function pick(attendanceId: string) {
    if (!socket || !state || !canDraftPick) return;
    const team = pickTeamColor();
    const bench = state.isBavi
      ? teamStartersReady(team)
      : state.phase === "READY";
    if (!bench && !selectedSlot) return;
    socket.emit("pick_player", {
      matchId,
      attendanceId,
      team,
      slot: bench ? null : selectedSlot,
    });
  }

  function moveSlot(team: string, fromSlot: string, toSlot: string) {
    if (!socket) return;
    socket.emit("move_slot", { matchId, team, fromSlot, toSlot });
  }

  function canRearrange(teamColor: string) {
    if (!state || state.status !== "PICKING") return false;
    if (state.phase !== "DRAFT" && state.phase !== "READY") return false;
    if (teamConfirmed(teamColor)) return false;
    if (isDiretoria) return true;
    if (teamColor === state.blueTeamColor && isBlueCaptain) return true;
    if (teamColor === state.yellowTeamColor && isYellowCaptain) return true;
    return false;
  }

  function unpick(attendanceId: string) {
    if (!socket || !canDraftPick) return;
    socket.emit("unpick_player", { matchId, attendanceId });
  }

  async function finishLineup() {
    if (!accessToken || !isDiretoria) return;
    try {
      await apiGoLive(accessToken, matchId);
      toast.success("Partida em andamento");
      const next = await apiGetLineup(accessToken, matchId);
      applyState(next);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Falha ao ir para LIVE",
      );
    }
  }

  async function confirmTeam(team: string) {
    if (!accessToken) return;
    try {
      const next = await apiConfirmTeamLineup(accessToken, matchId, team);
      applyState(next);
      toast.success("Lista confirmada");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Falha ao confirmar a lista",
      );
    }
  }

  async function reopenTeam(team: string) {
    if (!accessToken || !isDiretoria) return;
    try {
      const next = await apiReopenTeamLineup(accessToken, matchId, team);
      applyState(next);
      toast.success("Lista reaberta");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Falha ao reabrir a lista",
      );
    }
  }

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const steps = buildMatchSteps(matchId, state?.status, "bate");
  if (!state || !unlocked) {
    return <LoadingScreen variant="plain" />;
  }

  const turnLabel = state
    ? `Vez do ${teamName(state.currentTurn)}${
        state.currentTurn === state.blueTeamColor
          ? state.blueCaptainName
            ? ` (${state.blueCaptainName})`
            : ""
          : state.yellowCaptainName
            ? ` (${state.yellowCaptainName})`
            : ""
      }`
    : "";

  let draftTeamColor = state?.currentTurn ?? TeamColor.BLUE;
  let draftTactic: string = DEFAULT_TACTIC;
  let draftPlayers = state?.blue ?? [];
  if (state) {
    if (isCaptainOnly && myTeamColor) {
      draftTeamColor = myTeamColor;
    } else if (state.isBavi && isDiretoria) {
      draftTeamColor =
        baviDraftSide === "blue" ? state.blueTeamColor : state.yellowTeamColor;
    } else {
      draftTeamColor = state.currentTurn;
    }
    const onBlueSide = draftTeamColor === state.blueTeamColor;
    draftTactic = onBlueSide ? state.blueTactic : state.yellowTactic;
    draftPlayers = onBlueSide ? state.blue : state.yellow;
  }

  const draftAccent =
    draftTeamColor === state?.yellowTeamColor ||
    draftTeamColor === TeamColor.VITORIA
      ? "yellow"
      : "blue";

  const draftClub = state?.isBavi ? baviClub(draftTeamColor) : null;
  const draftOnBench = state
    ? state.isBavi
      ? teamStartersReady(draftTeamColor)
      : state.phase === "READY"
    : false;

  const availablePlayers = (state?.available ?? []).filter((row) => {
    if (row.userRole === "GOLEIRO") {
      return draftOnBench || selectedSlot === "GK";
    }
    return !state?.isBavi || row.allowedTeam === draftTeamColor;
  });

  const draftOpenSlots =
    canDraftPick && !draftOnBench
      ? draftTeamColor === state?.blueTeamColor
        ? (state?.blueOpenSlots ?? state?.openSlots ?? [])
        : (state?.yellowOpenSlots ?? state?.openSlots ?? [])
      : [];

  const unpickCandidates =
    ((state?.phase === "DRAFT" || state?.phase === "READY") &&
      state.status === "PICKING" &&
      canDraftPick)
      ? (isCaptainOnly || (state.isBavi && isDiretoria)
          ? draftPlayers
          : [...state.blue, ...state.yellow]
        ).filter((p) => {
          if (isDiretoria) return true;
          const captainId =
            p.team === state.blueTeamColor
              ? state.blueCaptainId
              : state.yellowCaptainId;
          return !p.userId || p.userId !== captainId;
        })
      : [];

  const bothLineupsConfirmed = Boolean(
    state?.blueLineupConfirmed && state?.yellowLineupConfirmed,
  );
  const captainDraftView = Boolean(
    isCaptainOnly && state?.status === "PICKING" && !bothLineupsConfirmed,
  );
  const showPickSection =
    Boolean(state) &&
    !isSpectator &&
    state.status === "PICKING" &&
    state.phase !== "TACTICS" &&
    (canDraftPick ||
      captainDraftView ||
      Boolean(
        isDiretoria &&
          state.isBavi &&
          !(state.blueLineupConfirmed && state.yellowLineupConfirmed),
      ));

  return (
    <AppShell>
      <MatchBackLink href={base} label="Partida" />
      <div className="mt-3">
        <MatchStepper steps={steps} />
      </div>

      <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-extrabold text-baba-blue">
        {state.isBavi ? "Escalação" : "Bate"}
      </h1>
      {matchReadonlyMessage(state.status) && (
        <p className="mt-3 rounded-lg bg-baba-yellow/25 px-3 py-2 text-sm font-semibold text-baba-blue-deep">
          {matchReadonlyMessage(state.status)}
        </p>
      )}
      {state && state.phase === "TACTICS" && state.status !== "PICKING" && (
        <EmptyState
          className="mt-6"
          title="A tática é escolhida no bate de times"
          description={
            state.status === "DRAFT" || state.status === "ATTENDANCE"
              ? state.isBavi
                ? "Defina os capitães e inicie a escalação para liberar a escolha."
                : "Defina os capitães, sorteie a moeda e inicie o bate para liberar a escolha."
              : "Esta partida não está na etapa de bate de times."
          }
          action={
            isDiretoria && state.status === "ATTENDANCE" ? (
              <Link
                href={`${base}/capitaes`}
                className={`${buttonVariants()} min-h-11 font-extrabold`}
              >
                {state.isBavi ? "Capitães" : "Capitães e moeda"}
              </Link>
            ) : undefined
          }
        />
      )}

      {(!state || state.phase !== "TACTICS" || state.status === "PICKING") && (
      <p className="text-sm font-semibold text-muted-foreground">
        <strong>
          {state
            ? state.phase === "READY" && state.status === "PICKING"
              ? "Escolha dos reservas"
              : PHASE_LABELS[state.phase]
            : "…"}
        </strong>
        {!state.isBavi &&
          isDiretoria &&
          (state?.phase === "DRAFT" ||
            (state?.phase === "READY" && state.status === "PICKING")) && (
          <>
            {" "}
            ·{" "}
            <ClubCrest club={state.currentTurn} size={20} className="mr-1 inline-block align-middle" />
            <strong>{turnLabel}</strong>
          </>
        )}
      </p>
      )}

      {state?.phase === "TACTICS" && state.status === "PICKING" && (
        <div
          className={
            isCaptainOnly ? "mt-6 space-y-4" : "mt-6 grid gap-4 md:grid-cols-2"
          }
        >
          {(!isCaptainOnly || isBlueCaptain) && (
            <TacticCard
              title={teamTitle(state.blueTeamColor)}
              teamColor={state.blueTeamColor}
              confirmed={state.blueTacticConfirmed}
              canEdit={canConfirmTactic(state.blueTeamColor)}
              onPreview={(tactic) =>
                void previewTactic(state.blueTeamColor, tactic)
              }
              onConfirm={(tactic) =>
                void confirmTactic(state.blueTeamColor, tactic)
              }
              initialTactic={state.blueTactic || DEFAULT_TACTIC}
              captainName={state.blueCaptainName}
              captainPositions={state.blueCaptainPositions ?? []}
              accent="blue"
            />
          )}
          {(!isCaptainOnly || isYellowCaptain) && (
            <TacticCard
              title={teamTitle(state.yellowTeamColor)}
              teamColor={state.yellowTeamColor}
              confirmed={state.yellowTacticConfirmed}
              canEdit={canConfirmTactic(state.yellowTeamColor)}
              onPreview={(tactic) =>
                void previewTactic(state.yellowTeamColor, tactic)
              }
              onConfirm={(tactic) =>
                void confirmTactic(state.yellowTeamColor, tactic)
              }
              initialTactic={state.yellowTactic || DEFAULT_TACTIC}
              captainName={state.yellowCaptainName}
              captainPositions={state.yellowCaptainPositions ?? []}
              accent="yellow"
            />
          )}
        </div>
      )}

      {state && state.phase !== "TACTICS" && !captainDraftView && (
        <div className="mt-6">
          <DualPitchBoard
            left={{
              teamLabel: teamTitle(state.blueTeamColor),
              teamColor: state.blueTeamColor,
              tactic: state.blueTactic,
              players: state.blue,
              accent: "blue",
              benchAlign: "left",
            }}
            right={{
              teamLabel: teamTitle(state.yellowTeamColor),
              teamColor: state.yellowTeamColor,
              tactic: state.yellowTactic,
              players: state.yellow,
              accent: "yellow",
              benchAlign: "right",
            }}
          />
        </div>
      )}

      {state && showPickSection && (
        <>
          {state.isBavi && isDiretoria && (
            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                type="button"
                variant={baviDraftSide === "blue" ? "default" : "outline"}
                className="font-extrabold"
                onClick={() => setBaviDraftSide("blue")}
              >
                {teamTitle(state.blueTeamColor)}
              </Button>
              <Button
                type="button"
                variant={baviDraftSide === "yellow" ? "default" : "outline"}
                className="font-extrabold"
                onClick={() => setBaviDraftSide("yellow")}
              >
                {teamTitle(state.yellowTeamColor)}
              </Button>
            </div>
          )}
          <section className="mt-8">
            <h2 className="text-center text-sm font-extrabold uppercase text-baba-blue">
              {draftOnBench
                ? isCaptainOnly
                  ? "Ajuste as posições do seu time"
                  : state.isBavi
                    ? `Ajuste as posições (${teamName(draftTeamColor)})`
                    : `Ajuste as posições (${turnLabel})`
                : isCaptainOnly
                  ? "Escolha a posição do seu time"
                  : state.isBavi
                    ? `Escolha a posição (${teamName(draftTeamColor)})`
                    : `Escolha a posição (${turnLabel})`}
            </h2>
            <div className="mx-auto mt-3 max-w-md">
              <PitchBoard
                teamLabel={isCaptainOnly ? "Seu time" : teamTitle(draftTeamColor)}
                teamColor={draftTeamColor}
                tactic={draftTactic}
                players={draftPlayers}
                accent={draftAccent}
                interactive={canDraftPick && !draftOnBench}
                selectedSlotId={selectedSlot}
                openSlotIds={
                  !draftOnBench ? draftOpenSlots.map((s) => s.slotId) : []
                }
                onSlotClick={setSelectedSlot}
                rearrange={canRearrange(draftTeamColor)}
                onMoveSlot={(fromSlot, toSlot) =>
                  moveSlot(draftTeamColor, fromSlot, toSlot)
                }
                showBench={isCaptainOnly}
              />
            </div>
            {canDraftPick && !draftOnBench && !selectedSlot && (
              <p className="mx-auto mt-2 max-w-md text-center text-xs font-semibold text-muted-foreground">
                Toque em uma posição vaga no campo.
              </p>
            )}
          </section>

          {canDraftPick && (
          <section className="mt-8">
            <h2 className={`flex items-center gap-2 text-sm font-extrabold uppercase ${draftClub?.text ?? "text-baba-blue"}`}>
              {draftClub && <ClubCrest club={draftTeamColor} size={24} />}
              {draftClub ? `Disponíveis para o ${draftClub.name}` : "Jogadores disponíveis"}
            </h2>
            {state.isBavi && (
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                {availablePlayers.length
                  ? "Só aparecem jogadores que têm este clube como time do coração."
                  : "Não há mais jogadores deste clube disponíveis na lista de presença."}
              </p>
            )}
            <ul className="mt-3 space-y-2">
              {availablePlayers.map((row) => {
                const fit = selectedSlot
                  ? positionFitLevel(
                      selectedSlot,
                      row.positions as PlayerPosition[],
                    )
                  : "unknown";
                const pickable = row.canPick !== false;
                return (
                  <li
                    key={row.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 ring-1 ring-baba-blue/15 ${
                      pickable ? "bg-card" : "bg-muted/60"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      {row.arrivalOrder != null && (
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-baba-blue text-xs font-extrabold text-white">
                          {row.arrivalOrder}
                        </span>
                      )}
                      <div>
                        <span className="text-sm font-bold">
                          {playerPitchLabel({
                            displayName:
                              row.displayName ??
                              (row.kind === "GUEST"
                                ? (row.guestName ?? "Convidado")
                                : (row.userName ?? "Jogador")),
                            shirtNumber: row.shirtNumber,
                          })}
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {row.positions.map((p) => (
                            <span
                              key={p}
                              className="text-[10px] font-bold text-muted-foreground"
                            >
                              {POSITION_LABELS_PT[p as PlayerPosition] ?? p}
                            </span>
                          ))}
                        </div>
                        {!pickable && !state.isBavi && state.phase === "DRAFT" && (
                          <p className="mt-1 text-[10px] font-bold text-muted-foreground">
                            Fora dos 20 primeiros da chegada
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedSlot && pickable && <FitBadge level={fit} />}
                      {canDraftPick &&
                        pickable &&
                        (draftOnBench || selectedSlot) && (
                        <Button
                          type="button"
                          size="sm"
                          className="font-extrabold"
                          onClick={() => pick(row.id)}
                        >
                          Escolher
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
          )}

          {canDraftPick && unpickCandidates.length > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-extrabold uppercase text-baba-blue">
                Desfazer escolha
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {unpickCandidates.map((p) => (
                  <Button
                    key={p.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="text-xs font-bold text-red-800"
                    onClick={() => unpick(p.attendanceId)}
                  >
                    ✕ {playerPitchLabel(p)}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {isSpectator &&
        (state?.phase === "DRAFT" ||
          (state?.phase === "READY" && state.status === "PICKING")) && (
        <p className="mt-6 rounded-md bg-muted px-4 py-3 text-sm font-semibold">
          Acompanhe a escalação ao vivo.
        </p>
      )}

      {state.status === "PICKING" && state.phase !== "TACTICS" && (
          <div className="mt-8 flex flex-col gap-3">
            {(isBlueCaptain || isDiretoria) &&
              teamRosterComplete(state.blueTeamColor) &&
              !state.blueLineupConfirmed && (
                <Button
                  type="button"
                  className="min-h-11 font-extrabold"
                  onClick={() => void confirmTeam(state.blueTeamColor)}
                >
                  Confirmar lista do {teamName(state.blueTeamColor)}
                </Button>
              )}
            {(isYellowCaptain || isDiretoria) &&
              teamRosterComplete(state.yellowTeamColor) &&
              !state.yellowLineupConfirmed && (
                <Button
                  type="button"
                  className="min-h-11 font-extrabold"
                  onClick={() => void confirmTeam(state.yellowTeamColor)}
                >
                  Confirmar lista do {teamName(state.yellowTeamColor)}
                </Button>
              )}
            {isDiretoria && state.blueLineupConfirmed && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 font-extrabold"
                onClick={() => void reopenTeam(state.blueTeamColor)}
              >
                Reabrir lista do {teamName(state.blueTeamColor)}
              </Button>
            )}
            {isDiretoria && state.yellowLineupConfirmed && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 font-extrabold"
                onClick={() => void reopenTeam(state.yellowTeamColor)}
              >
                Reabrir lista do {teamName(state.yellowTeamColor)}
              </Button>
            )}
            {isDiretoria &&
              state.blueLineupConfirmed &&
              state.yellowLineupConfirmed &&
              state.phase === "READY" && (
                <Button
                  type="button"
                  className="min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep"
                  onClick={() => void finishLineup()}
                >
                  Iniciar partida
                </Button>
              )}
          </div>
        )}
    </AppShell>
  );
}

function TacticCard({
  title,
  teamColor,
  confirmed,
  canEdit,
  onPreview,
  onConfirm,
  initialTactic,
  captainName,
  captainPositions,
  accent,
}: {
  title: string;
  teamColor: string;
  confirmed: boolean;
  canEdit: boolean;
  onPreview: (tactic: string) => void;
  onConfirm: (tactic: string) => void;
  initialTactic: string;
  captainName: string | null;
  captainPositions: string[];
  accent: "blue" | "yellow";
}) {
  const [tactic, setTactic] = useState(initialTactic || DEFAULT_TACTIC);

  useEffect(() => {
    setTactic(initialTactic || DEFAULT_TACTIC);
  }, [initialTactic]);

  const club = baviClub(teamColor);
  const captainSlot = bestCaptainSlot(tactic, captainPositions);
  const preview =
    captainName && !confirmed
      ? [{ slotId: captainSlot, displayName: captainName }]
      : undefined;

  return (
    <Card className={`border-2 ${club?.border ?? "border-baba-blue/20"}`}>
      <CardHeader>
        <CardTitle className={`flex items-center gap-2 text-sm font-extrabold uppercase ${club?.text ?? "text-baba-blue"}`}>
          <ClubCrest club={teamColor} size={28} />
          {club?.name ?? title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {canEdit && !confirmed ? (
          <Select
            items={TACTIC_ITEMS}
            value={tactic}
            onValueChange={(value) => {
              if (typeof value !== "string" || value === tactic) return;
              setTactic(value);
              onPreview(value);
            }}
          >
            <SelectTrigger aria-label={`Tática do ${club?.name ?? title}`} className="min-h-11 w-full font-bold">
              <SelectValue placeholder="Tática" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              {TACTIC_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className="text-lg font-extrabold">{tactic}</p>
        )}
        <p className="text-xs text-muted-foreground">
          O capitão entra automaticamente na vaga de melhor encaixe (
          {captainSlot}).
        </p>
        <PitchBoard
          teamLabel={title}
          teamColor={teamColor}
          tactic={tactic}
          players={[]}
          accent={accent}
          previewOccupants={preview}
        />
        {confirmed ? (
          <p className="text-sm font-bold text-green-700">Tática confirmada</p>
        ) : (
          canEdit && (
            <Button
              type="button"
              className="font-extrabold"
              onClick={() => onConfirm(tactic)}
            >
              Confirmar tática
            </Button>
          )
        )}
        {!canEdit && !confirmed && (
          <p className="text-xs font-medium text-muted-foreground">
            Aguardando capitão ou diretoria.
          </p>
        )}
      </CardContent>
    </Card>
  );
}