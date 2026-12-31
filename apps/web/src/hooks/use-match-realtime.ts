"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  ensureAccessToken,
  refreshAccessToken,
  type LineupState,
  type MatchScoreboard,
  type PublicAttendance,
  type PublicMatch,
} from "@/lib/api";
import { createLineupSocket } from "@/lib/lineup-socket";
import { useAuthStore } from "@/stores/auth-store";

export function useMatchRealtime(
  matchId: string | undefined,
  enabled: boolean,
  onLineup?: (state: LineupState) => void,
): Socket | null {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [socket, setSocket] = useState<Socket | null>(null);
  const onLineupRef = useRef(onLineup);
  onLineupRef.current = onLineup;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const routerRef = useRef(router);
  routerRef.current = router;

  useEffect(() => {
    if (!enabled || !matchId || !accessToken) {
      setSocket(null);
      return;
    }

    let cancelled = false;
    let sock: Socket | null = null;

    const start = async () => {
      const token = await ensureAccessToken();
      if (!token || cancelled) return;

      sock = createLineupSocket(token);
      if (cancelled) {
        sock.disconnect();
        return;
      }
      setSocket(sock);

      sock.on("connect", () => {
        sock?.emit("join_match", { matchId });
      });
      const redirectIfPicking = (status: string | undefined) => {
        if (!matchId || status !== "PICKING") return;
        const currentPath = pathnameRef.current;
        if (!currentPath) return;
        const matchBase = `/partidas/${matchId}`;
        const escalacao = `${matchBase}/escalacao`;
        if (!currentPath.startsWith(matchBase)) return;
        if (currentPath === escalacao || currentPath.startsWith(`${escalacao}/`)) {
          return;
        }
        routerRef.current.replace(escalacao);
      };
      sock.on("lineup_state", (payload: LineupState) => {
        queryClient.setQueryData(["lineup", matchId], payload);
        onLineupRef.current?.(payload);
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
        redirectIfPicking(payload.status);
      });
      sock.on("match_updated", (payload: PublicMatch) => {
        queryClient.setQueryData(["match", matchId], payload);
        void queryClient.invalidateQueries({ queryKey: ["matches"] });
        redirectIfPicking(payload.status);
      });
      sock.on("attendance_updated", (payload: PublicAttendance[]) => {
        queryClient.setQueryData(["attendance", matchId], payload);
        void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
      });
      sock.on("scoreboard_updated", (payload: MatchScoreboard) => {
        queryClient.setQueryData(["scoreboard", matchId], payload);
        void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
        void queryClient.invalidateQueries({ queryKey: ["motm", matchId] });
      });
      sock.on("error", (payload: { message?: string }) => {
        const message = payload?.message ?? "";
        if (
          message !== "Token inválido" &&
          message !== "Token JWT obrigatório"
        ) {
          return;
        }
        void refreshAccessToken().then((next) => {
          if (!next || cancelled || !sock) return;
          sock.disconnect();
          sock.connect();
        });
      });
    };

    void start();

    return () => {
      cancelled = true;
      sock?.disconnect();
      setSocket(null);
    };
  }, [accessToken, enabled, matchId, queryClient]);

  return socket;
}
