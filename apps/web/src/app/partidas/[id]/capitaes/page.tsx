"use client";

import { UserRole } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { ClubCrest, baviClub, teamName } from "@/components/bavi/bavi-teams";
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
  const captainItems = (excludeId?: string | null) =>
    members
      .filter((m) => m.userId !== excludeId)
      .map((m) => ({
        value: m.userId!,
        label: `#${m.arrivalOrder} ${m.userName}`,
      }));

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
        <Card className={`border-2 ${baviClub(match?.blueTeamColor)?.border ?? "border-baba-blue/20"}`}>
          <CardHeader>
            <CardTitle className={`flex items-center gap-2 text-sm font-extrabold uppercase ${baviClub(match?.blueTeamColor)?.text ?? "text-baba-blue"}`}>
              <ClubCrest club={match?.blueTeamColor} size={36} />
              Capitão {teamName(match?.blueTeamColor)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CaptainSelect
              label={`Capitão ${teamName(match?.blueTeamColor)}`}
              items={captainItems(match?.yellowCaptainId)}
              value={match?.blueCaptainId ?? null}
              onChange={(value) =>
                updateCaptains.mutate({
                  blueCaptainId: value,
                  yellowCaptainId: match?.yellowCaptainId,
                })
              }
            />
          </CardContent>
        </Card>
        <Card className={`border-2 ${baviClub(match?.yellowTeamColor)?.border ?? "border-baba-blue/20"}`}>
          <CardHeader>
            <CardTitle className={`flex items-center gap-2 text-sm font-extrabold uppercase ${baviClub(match?.yellowTeamColor)?.text ?? "text-baba-blue"}`}>
              <ClubCrest club={match?.yellowTeamColor} size={36} />
              Capitão {teamName(match?.yellowTeamColor)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CaptainSelect
              label={`Capitão ${teamName(match?.yellowTeamColor)}`}
              items={captainItems(match?.blueCaptainId)}
              value={match?.yellowCaptainId ?? null}
              onChange={(value) =>
                updateCaptains.mutate({
                  yellowCaptainId: value,
                  blueCaptainId: match?.blueCaptainId,
                })
              }
            />
          </CardContent>
        </Card>
      </div>

      <div className="mt-8">
        <CoinToss
          blueLabel={teamName(match?.blueTeamColor, `Time ${match?.blueTeamColor}`)}
          yellowLabel={teamName(match?.yellowTeamColor, `Time ${match?.yellowTeamColor}`)}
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

const NO_CAPTAIN = "none";

function CaptainSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: { value: string; label: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const options = value
    ? [{ value: NO_CAPTAIN, label: "Remover capitão" }, ...items]
    : items;
  return (
    <Select
      items={options}
      value={value}
      disabled={options.length === 0}
      onValueChange={(next) => {
        if (typeof next !== "string" || next === value) return;
        onChange(next === NO_CAPTAIN ? null : next);
      }}
    >
      <SelectTrigger aria-label={label} className="min-h-11 w-full font-semibold">
        <SelectValue placeholder={options.length ? "Selecionar…" : "Nenhum jogador disponível"} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
