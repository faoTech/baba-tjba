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
  TeamColor,
} from "@baba-tjba/shared";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import type { Socket } from "socket.io-client";
import { AppShell } from "@/components/app-shell";
import { ClubCrest, baviClub, teamName } from "@/components/bavi/bavi-teams";
import { EmptyState } from "@/components/empty-state";
import { FitBadge } from "@/components/fit-badge";
import { LoadingScreen } from "@/components/loading-screen";
import { MatchStepper } from "@/components/match-stepper";
import { useMatchStepGuard } from "@/hooks/use-match-step-guard";
import { buildMatchSteps } from "@/lib/match-steps";
import { matchReadonlyMessage } from "@/lib/match-status";
import { PitchBoard } from "@/components/pitch-board";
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
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  apiConfirmTeamTactic,
  apiGetLineup,
  apiGoLive,
  type LineupState,
} from "@/lib/api";
import { createLineupSocket } from "@/lib/lineup-socket";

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
  const [socket, setSocket] = useState<Socket | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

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

  useEffect(() => {
    if (!ready || !accessToken || !matchId) return;

    let active = true;
    let sock: Socket | null = null;

    (async () => {
      try {
        const initial = await apiGetLineup(accessToken, matchId);
        if (!active) return;
        applyState(initial);

        sock = createLineupSocket(accessToken);
        setSocket(sock);
        sock.on("connect", () => sock?.emit("join_match", { matchId }));
        sock.on("lineup_state", (payload: LineupState) => applyState(payload));
        sock.on("error", (payload: { message?: string }) => {
          toast.error(payload?.message ?? "Erro no bate de times");
        });
      } catch {
        toast.error("Não foi possível carregar a escalação");
      }
    })();

    return () => {
      active = false;
      sock?.disconnect();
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

  const canDraftPick = useMemo(() => {
    if (!state || (state.phase !== "DRAFT" && state.phase !== "READY")) return false;
    if (state.phase === "READY" && state.status !== "PICKING") return false;
    if (isDiretoria) return true;
    if (state.currentTurn === state.blueTeamColor && isBlueCaptain) return true;
    if (state.currentTurn === state.yellowTeamColor && isYellowCaptain) {
      return true;
    }
    return false;
  }, [state, isDiretoria, isBlueCaptain, isYellowCaptain]);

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

  function pick(attendanceId: string) {
    if (!socket || !state || !canDraftPick) return;
    if (state.phase === "DRAFT" && !selectedSlot) return;
    socket.emit("pick_player", {
      matchId,
      attendanceId,
      team: state.currentTurn,
      slot: state.phase === "READY" ? null : selectedSlot,
    });
  }

  function moveSlot(team: string, fromSlot: string, toSlot: string) {
    if (!socket) return;
    socket.emit("move_slot", { matchId, team, fromSlot, toSlot });
  }

  function canRearrange(teamColor: string) {
    if (!state || state.status !== "PICKING") return false;
    if (state.phase !== "DRAFT" && state.phase !== "READY") return false;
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
    } catch {
      toast.error("Falha ao ir para LIVE");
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
      const onMyBlue = myTeamColor === state.blueTeamColor;
      draftTactic = onMyBlue ? state.blueTactic : state.yellowTactic;
      draftPlayers = onMyBlue ? state.blue : state.yellow;
    } else {
      const onBlueSide = state.currentTurn === state.blueTeamColor;
      draftTactic = onBlueSide ? state.blueTactic : state.yellowTactic;
      draftPlayers = onBlueSide ? state.blue : state.yellow;
    }
  }

  const draftAccent =
    draftTeamColor === state?.yellowTeamColor ||
    draftTeamColor === TeamColor.VITORIA
      ? "yellow"
      : "blue";

  const draftClub = state?.isBavi ? baviClub(draftTeamColor) : null;
  const availablePlayers = (state?.available ?? []).filter((row) => {
    if (row.userRole === "GOLEIRO") {
      return state?.phase === "READY" || selectedSlot === "GK";
    }
    return !state?.isBavi || row.allowedTeam === draftTeamColor;
  });

  const draftOpenSlots =
    state?.phase === "DRAFT" && canDraftPick ? state.openSlots : [];

  const unpickCandidates =
    (state?.phase === "DRAFT" ||
      (state?.phase === "READY" && state.status === "PICKING")) &&
    canDraftPick
      ? (isCaptainOnly
          ? isBlueCaptain
            ? state.blue
            : state.yellow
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

  return (
    <AppShell>
      <Link
        href={base}
        className="inline-flex items-center gap-1 text-sm font-bold text-baba-blue underline-offset-2 hover:underline"
      >
        <ChevronLeft className="size-4" />
        Partida
      </Link>
      <div className="mt-3">
        <MatchStepper steps={steps} />
      </div>

      <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-extrabold text-baba-blue">
        Bate de times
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
              ? "Defina os capitães, sorteie a moeda e inicie o bate para liberar a escolha."
              : "Esta partida não está na etapa de bate de times."
          }
          action={
            isDiretoria && state.status === "ATTENDANCE" ? (
              <Link
                href={`${base}/capitaes`}
                className={`${buttonVariants()} min-h-11 font-extrabold`}
              >
                Capitães e moeda
              </Link>
            ) : undefined
          }
        />
      )}

      {(!state || state.phase !== "TACTICS" || state.status === "PICKING") && (
      <p className="text-sm font-semibold text-muted-foreground">
        Fase:{" "}
        <strong>
          {state
            ? state.phase === "READY" && state.status === "PICKING"
              ? "Escolha dos reservas"
              : PHASE_LABELS[state.phase]
            : "…"}
        </strong>
        {(state?.phase === "DRAFT" ||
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
              title={`Time ${teamName(state.blueTeamColor)}`}
              teamColor={state.blueTeamColor}
              confirmed={state.blueTacticConfirmed}
              canEdit={canConfirmTactic(state.blueTeamColor)}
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
              title={`Time ${teamName(state.yellowTeamColor)}`}
              teamColor={state.yellowTeamColor}
              confirmed={state.yellowTacticConfirmed}
              canEdit={canConfirmTactic(state.yellowTeamColor)}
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

      {state && state.phase === "READY" && isCaptainOnly && myTeamColor && (
        <div className="mt-6 max-w-md">
          <PitchBoard
            teamLabel="Seu time"
            teamColor={myTeamColor}
            tactic={
              myTeamColor === state.blueTeamColor
                ? state.blueTactic
                : state.yellowTactic
            }
            players={
              myTeamColor === state.blueTeamColor ? state.blue : state.yellow
            }
            accent={draftAccent}
            rearrange={canRearrange(myTeamColor)}
            onMoveSlot={(fromSlot, toSlot) =>
              moveSlot(myTeamColor, fromSlot, toSlot)
            }
          />
        </div>
      )}

      {state && state.phase !== "TACTICS" && !isCaptainOnly && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <PitchBoard
            teamLabel={`Time ${teamName(state.blueTeamColor)}`}
            teamColor={state.blueTeamColor}
            tactic={state.blueTactic}
            players={state.blue}
            accent="blue"
            rearrange={canRearrange(state.blueTeamColor)}
            onMoveSlot={(fromSlot, toSlot) =>
              moveSlot(state.blueTeamColor, fromSlot, toSlot)
            }
          />
          <PitchBoard
            teamLabel={`Time ${teamName(state.yellowTeamColor)}`}
            teamColor={state.yellowTeamColor}
            tactic={state.yellowTactic}
            players={state.yellow}
            accent="yellow"
            rearrange={canRearrange(state.yellowTeamColor)}
            onMoveSlot={(fromSlot, toSlot) =>
              moveSlot(state.yellowTeamColor, fromSlot, toSlot)
            }
          />
        </div>
      )}

      {state &&
        (state.phase === "DRAFT" ||
          (state.phase === "READY" && state.status === "PICKING")) && (
        <>
          {state.phase === "DRAFT" && (
          <section className="mt-8">
            <h2 className="text-sm font-extrabold uppercase text-baba-blue">
              Escolha a posição ({turnLabel})
            </h2>
            <div className="mt-3 max-w-md">
              <PitchBoard
                teamLabel={isCaptainOnly ? "Seu time" : "Time da vez"}
                teamColor={draftTeamColor}
                tactic={draftTactic}
                players={draftPlayers}
                accent={draftAccent}
                interactive={canDraftPick}
                selectedSlotId={selectedSlot}
                openSlotIds={draftOpenSlots.map((s) => s.slotId)}
                onSlotClick={setSelectedSlot}
                rearrange={canRearrange(draftTeamColor)}
                onMoveSlot={(fromSlot, toSlot) =>
                  moveSlot(draftTeamColor, fromSlot, toSlot)
                }
              />
            </div>
            {canDraftPick && !selectedSlot && (
              <p className="mt-2 text-xs font-semibold text-muted-foreground">
                Toque em uma posição vaga no campo.
              </p>
            )}
          </section>
          )}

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
                return (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 ring-1 ring-baba-blue/15"
                  >
                    <div>
                      <span className="text-sm font-bold">
                        {row.arrivalOrder != null ? `#${row.arrivalOrder} ` : ""}
                        {row.kind === "GUEST" ? row.guestName : row.userName}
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
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedSlot && <FitBadge level={fit} />}
                      {canDraftPick && (state.phase === "READY" || selectedSlot) && (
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
                    ✕ {p.displayName}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {!canDraftPick &&
        (state?.phase === "DRAFT" ||
          (state?.phase === "READY" && state.status === "PICKING")) && (
        <p className="mt-6 rounded-md bg-muted px-4 py-3 text-sm font-semibold">
          Acompanhe o bate ao vivo. {turnLabel}
        </p>
      )}

      {isDiretoria && state?.phase === "READY" && state.status === "PICKING" && (
        <Button
          type="button"
          className="mt-8 min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep"
          onClick={() => void finishLineup()}
        >
          Confirmar escalação e ir LIVE
        </Button>
      )}
    </AppShell>
  );
}

function TacticCard({
  title,
  teamColor,
  confirmed,
  canEdit,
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
              if (typeof value === "string") setTactic(value);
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