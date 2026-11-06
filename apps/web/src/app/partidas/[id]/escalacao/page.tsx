"use client";

import { TeamColor } from "@baba-tjba/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import type { Socket } from "socket.io-client";
import { AppShell } from "@/components/app-shell";
import { PitchBoard } from "@/components/pitch-board";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  apiGetLineup,
  apiGoLive,
  apiStartLineup,
  type LineupState,
} from "@/lib/api";
import { createLineupSocket } from "@/lib/lineup-socket";

export default function EscalacaoPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const [state, setState] = useState<LineupState | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [pickTeam, setPickTeam] = useState<string>(TeamColor.BLUE);
  const [connected, setConnected] = useState(false);

  const isDiretoria = user?.role === "DIRETORIA";
  const canPick = useMemo(() => {
    if (!user || !state) return false;
    if (isDiretoria) return true;
    if (user.id === state.blueCaptainId || user.id === state.yellowCaptainId) {
      return true;
    }
    return false;
  }, [user, state, isDiretoria]);

  const applyState = useCallback((next: LineupState) => {
    setState(next);
    setPickTeam(next.currentTurn);
  }, []);

  useEffect(() => {
    if (!ready || !accessToken || !matchId) return;

    let active = true;
    let sock: Socket | null = null;

    (async () => {
      try {
        if (user?.role === "DIRETORIA") {
          await apiStartLineup(accessToken, matchId).catch(() => undefined);
        }
        const initial = await apiGetLineup(accessToken, matchId);
        if (!active) return;
        applyState(initial);

        sock = createLineupSocket(accessToken);
        setSocket(sock);

        sock.on("connect", () => {
          setConnected(true);
          sock?.emit("join_match", { matchId });
        });
        sock.on("disconnect", () => setConnected(false));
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
  }, [ready, accessToken, matchId, applyState, user?.role]);

  function pick(attendanceId: string) {
    if (!socket || !canPick) return;
    socket.emit("pick_player", {
      matchId,
      attendanceId,
      team: pickTeam,
    });
  }

  function unpick(attendanceId: string) {
    if (!socket || !canPick) return;
    socket.emit("unpick_player", { matchId, attendanceId });
  }

  async function finishLineup() {
    if (!accessToken) return;
    try {
      await apiGoLive(accessToken, matchId);
      toast.success("Partida em LIVE");
      const next = await apiGetLineup(accessToken, matchId);
      applyState(next);
    } catch {
      toast.error("Falha ao ir para LIVE");
    }
  }

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  return (
    <AppShell>
      <Link
        href={`/partidas/${matchId}`}
        className="text-sm font-bold text-[var(--baba-blue)] underline-offset-2 hover:underline"
      >
        ← Presença
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
            Bate de times
          </h1>
          <p className="text-sm font-semibold">
            Tática {state?.tactic ?? "4-3-3"} · Status{" "}
            <strong>{state?.status ?? "…"}</strong>
          </p>
          <p className="text-xs font-medium text-[var(--baba-ink)]/70">
            Socket: {connected ? "conectado" : "conectando…"} · Vez:{" "}
            <strong>{state?.currentTurn ?? "—"}</strong>
          </p>
        </div>
        {isDiretoria && state?.status === "PICKING" && (
          <button
            type="button"
            onClick={() => void finishLineup()}
            className="rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)]"
          >
            Confirmar e ir LIVE
          </button>
        )}
      </div>

      {canPick && (
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="text-xs font-extrabold uppercase text-[var(--baba-blue)]">
            Escolher para:
          </span>
          {[state?.blueTeamColor ?? TeamColor.BLUE, state?.yellowTeamColor ?? TeamColor.YELLOW].map(
            (team) => (
              <button
                key={team}
                type="button"
                onClick={() => setPickTeam(team)}
                className={`rounded-md px-3 py-1.5 text-xs font-extrabold ${
                  pickTeam === team
                    ? team === TeamColor.YELLOW || team === TeamColor.VITORIA
                      ? "bg-[var(--baba-yellow)] text-[var(--baba-blue-deep)]"
                      : "bg-[var(--baba-blue)] text-white"
                    : "bg-white ring-1 ring-[var(--baba-blue)]/30"
                }`}
              >
                {team}
              </button>
            ),
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <PitchBoard
          teamLabel="Time 1"
          teamColor={state?.blueTeamColor ?? "BLUE"}
          players={state?.blue ?? []}
          accent="blue"
        />
        <PitchBoard
          teamLabel="Time 2"
          teamColor={state?.yellowTeamColor ?? "YELLOW"}
          players={state?.yellow ?? []}
          accent="yellow"
        />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
          Disponíveis ({state?.available.length ?? 0})
        </h2>
        <p className="mt-1 text-xs font-medium text-[var(--baba-ink)]/70">
          Associados elegíveis primeiro; convidados depois.
        </p>
        <ul className="mt-3 space-y-2">
          {(state?.available ?? []).map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold ring-1 ring-[var(--baba-blue)]/15"
            >
              <span>
                #{row.arrivalOrder}{" "}
                {row.kind === "GUEST" ? row.guestName : row.userName}
                {row.kind === "GUEST" && (
                  <span className="text-xs text-[var(--baba-ink)]/60">
                    {" "}
                    (convidado)
                  </span>
                )}
              </span>
              {canPick && (
                <button
                  type="button"
                  onClick={() => pick(row.id)}
                  className="rounded-md bg-[var(--baba-blue)] px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  Escolher
                </button>
              )}
            </li>
          ))}
          {(state?.available.length ?? 0) === 0 && (
            <li className="text-sm text-[var(--baba-ink)]/70">
              Ninguém disponível — preencha a presença antes.
            </li>
          )}
        </ul>
      </section>

      {canPick && (
        <section className="mt-6">
          <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
            Desfazer escolha
          </h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {[...(state?.blue ?? []), ...(state?.yellow ?? [])].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => unpick(p.attendanceId)}
                className="rounded-md bg-red-50 px-2 py-1 text-xs font-bold text-red-800 ring-1 ring-red-200"
              >
                ✕ {p.displayName}
              </button>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
