"use client";

import { UserRole } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { CoinToss } from "@/components/coin-toss";
import { LoadingScreen } from "@/components/loading-screen";
import { MatchStepper } from "@/components/match-stepper";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiCoinToss,
  apiGetMatch,
  apiListAttendance,
  apiStartPicking,
  apiUpdateMatch,
} from "@/lib/api";

export default function CapitaesPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === UserRole.DIRETORIA;

  const matchQuery = useQuery({
    queryKey: ["match", matchId],
    enabled: ready && Boolean(accessToken && matchId),
    queryFn: () => apiGetMatch(accessToken!, matchId),
  });

  const attendanceQuery = useQuery({
    queryKey: ["attendance", matchId],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiListAttendance(accessToken!, matchId),
  });

  const updateCaptains = useMutation({
    mutationFn: (body: {
      blueCaptainId?: string | null;
      yellowCaptainId?: string | null;
    }) => apiUpdateMatch(accessToken!, matchId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao salvar capitães"),
  });

  const startPicking = useMutation({
    mutationFn: () => apiStartPicking(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Bate iniciado");
      router.push(`/partidas/${matchId}/escalacao`);
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Não foi possível iniciar o bate"),
  });

  if (!ready) return <LoadingScreen variant="plain" />;

  const match = matchQuery.data;
  const members = (attendanceQuery.data ?? []).filter(
    (a) => a.kind === "MEMBER" && a.userId,
  );

  const base = `/partidas/${matchId}`;
  const steps = [
    {
      id: "presenca",
      label: "Presença",
      href: base,
      done: true,
      active: false,
    },
    {
      id: "capitaes",
      label: "Capitães & moeda",
      href: `${base}/capitaes`,
      done: Boolean(match?.coinTossDone),
      active: true,
    },
    {
      id: "bate",
      label: "Bate",
      href: `${base}/escalacao`,
      done: match?.status === "LIVE" || match?.status === "FINISHED",
      active: false,
    },
    {
      id: "jogo",
      label: "Jogo",
      href: `${base}/jogo`,
      done: match?.status === "FINISHED",
      active: false,
    },
  ];

  if (!isDiretoria) {
    return (
      <AppShell>
        <PageHeader title="Capitães" description="Aguardando a diretoria." />
        <Link href={base} className="mt-4 text-sm font-bold text-baba-blue underline">
          Voltar à partida
        </Link>
      </AppShell>
    );
  }

  const canStart =
    match?.blueCaptainId &&
    match?.yellowCaptainId &&
    match?.coinTossDone &&
    match?.status === "ATTENDANCE";

  return (
    <AppShell>
      <Link
        href={base}
        className="text-sm font-bold text-baba-blue underline-offset-2 hover:underline"
      >
        ← Partida
      </Link>
      <div className="mt-3">
        <MatchStepper steps={steps} />
      </div>
      <PageHeader
        className="mt-4"
        title="Capitães & moeda"
        description="Escolha os capitães na lista de presença e sorteie quem começa o bate."
      />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card className="border-2 border-baba-blue/20">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase text-baba-blue">
              Capitão {match?.blueTeamColor}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <select
              className="min-h-11 w-full rounded-md border border-input px-3 font-semibold"
              value={match?.blueCaptainId ?? ""}
              onChange={(e) =>
                updateCaptains.mutate({
                  blueCaptainId: e.target.value || null,
                  yellowCaptainId: match?.yellowCaptainId,
                })
              }
            >
              <option value="">Selecionar…</option>
              {members
                .filter((m) => m.userId !== match?.yellowCaptainId)
                .map((m) => (
                  <option key={m.id} value={m.userId!}>
                    #{m.arrivalOrder} {m.userName}
                  </option>
                ))}
            </select>
          </CardContent>
        </Card>
        <Card className="border-2 border-baba-blue/20">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase text-baba-blue">
              Capitão {match?.yellowTeamColor}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <select
              className="min-h-11 w-full rounded-md border border-input px-3 font-semibold"
              value={match?.yellowCaptainId ?? ""}
              onChange={(e) =>
                updateCaptains.mutate({
                  yellowCaptainId: e.target.value || null,
                  blueCaptainId: match?.blueCaptainId,
                })
              }
            >
              <option value="">Selecionar…</option>
              {members
                .filter((m) => m.userId !== match?.blueCaptainId)
                .map((m) => (
                  <option key={m.id} value={m.userId!}>
                    #{m.arrivalOrder} {m.userName}
                  </option>
                ))}
            </select>
          </CardContent>
        </Card>
      </div>

      <div className="mt-8">
        <CoinToss
          blueLabel={`Time ${match?.blueTeamColor}`}
          yellowLabel={`Time ${match?.yellowTeamColor}`}
          winnerTeam={match?.firstPickTeam ?? null}
          blueTeamColor={match?.blueTeamColor ?? "BLUE"}
          yellowTeamColor={match?.yellowTeamColor ?? "YELLOW"}
          disabled={!match?.blueCaptainId || !match?.yellowCaptainId}
          onToss={async () => {
            const state = await apiCoinToss(accessToken!, matchId);
            void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
            return { firstPickTeam: state.firstPickTeam };
          }}
        />
      </div>

      <Button
        type="button"
        className="mt-8 min-h-11 w-full font-extrabold md:w-auto"
        disabled={!canStart || startPicking.isPending}
        onClick={() => startPicking.mutate()}
      >
        {startPicking.isPending ? "Iniciando…" : "Iniciar bate de times"}
      </Button>
    </AppShell>
  );
}