"use client";

import { MatchStatus, UserRole } from "@baba-tjba/shared";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { HomeMatchCard, LastResult } from "@/components/home/home-match-card";
import { CurrentTide, GroupSummary } from "@/components/home/home-summary";
import { LoadingScreen } from "@/components/loading-screen";
import { useMatchRealtime } from "@/hooks/use-match-realtime";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { useTideNowQuery } from "@/hooks/use-tides";
import { apiGetScoreboard, apiListAttendance, apiListMatches } from "@/lib/api";
import { selectHomeMatches } from "@/lib/home-match";

export default function Home() {
  const { ready, user, accessToken } = useRequireAuth();
  const tidesQuery = useTideNowQuery(accessToken, ready);
  const matches = useQuery({
    queryKey: ["matches"],
    enabled: ready,
    queryFn: () => apiListMatches(accessToken!),
  });

  // Reavaliar a agenda na virada do dia sem consultar a API a cada minuto.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 60_000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);

  const { featured, score } = selectHomeMatches(matches.data ?? [], now);
  const lastResult = featured?.status === MatchStatus.LIVE ? null : score;
  const active = featured && featured.status !== MatchStatus.DRAFT ? featured : null;
  const captain = active && (active.blueCaptainId === user?.id || active.yellowCaptainId === user?.id);
  const goalkeeper = featured?.goalkeepers?.some((player) => player.id === user?.id);
  useMatchRealtime(active?.id, ready && Boolean(active));

  const attendance = useQuery({
    queryKey: ["attendance", active?.id],
    enabled: ready && Boolean(active) && !captain && !goalkeeper,
    queryFn: () => apiListAttendance(accessToken!, active!.id),
  });
  const scoreboard = useQuery({
    queryKey: ["scoreboard", score?.id],
    enabled: ready && Boolean(score),
    queryFn: () => apiGetScoreboard(accessToken!, score!.id),
  });

  if (!ready || !user) {
    return <LoadingScreen />;
  }

  const present = attendance.data?.some((entry) => entry.userId === user.id);
  const personalNote = captain
    ? "Você é capitão"
    : goalkeeper
      ? "Você está escalado como goleiro"
      : present
        ? "Sua presença foi registrada"
        : undefined;
  const scoreProps = { score: scoreboard.data, loading: scoreboard.isLoading };

  return (
    <AppShell wide>
      <div className="mx-auto max-w-5xl text-base [overflow-wrap:anywhere]">
        <div className="mb-5 flex items-center gap-3">
          <Image
            src="/logo-baba-tjba.png"
            alt=""
            width={64}
            height={64}
            priority
            className="size-14 shrink-0 rounded-xl shadow-sm sm:size-16"
          />
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold leading-tight text-baba-blue-deep sm:text-4xl">
              Olá, {user.name.trim().split(/\s+/)[0]}!
            </h1>
            <p className="font-medium text-muted-foreground">Baba Amigos do TJBA · Desde 1991</p>
          </div>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[1.45fr_1fr] md:gap-5">
          <div className={lastResult ? undefined : "md:row-span-2"}>
            <HomeMatchCard
              match={featured}
              loading={matches.isLoading}
              error={matches.isError}
              isDiretoria={user.role === UserRole.DIRETORIA}
              personalNote={personalNote}
              liveScore={scoreProps}
            />
          </div>
          <CurrentTide tide={tidesQuery.data} loading={tidesQuery.isLoading} />
          <div className={lastResult ? "md:col-start-2 md:row-span-2 md:row-start-1" : undefined}>
            <GroupSummary user={user} showMatches={Boolean(featured)}>
              {lastResult && <LastResult match={lastResult} {...scoreProps} />}
            </GroupSummary>
          </div>
        </div>
      </div>
    </AppShell>
  );
}