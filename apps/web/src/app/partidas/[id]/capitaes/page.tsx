"use client";

import { UserRole } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMatchStepGuard } from "@/hooks/use-match-step-guard";
import { buildMatchSteps } from "@/lib/match-steps";
import { matchReadonlyMessage } from "@/lib/match-status";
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

  const match = matchQuery.data;
  const unlocked = useMatchStepGuard(matchId, match?.status, "capitaes");

  if (!ready) return <LoadingScreen variant="plain" />;

  const members = (attendanceQuery.data ?? []).filter(
    (a) => a.kind === "MEMBER" && a.userId && a.userRole !== "GOLEIRO",
  );
  const isBavi = match?.type === "BAVI";
  const clubFor = (team?: string) =>
    baviClub(team) ? team : team === match?.blueTeamColor ? "BAHIA" : "VITORIA";
  const fitsTeam = (userId: string | null | undefined, team?: string) =>
    !isBavi || members.some((m) => m.userId === userId && m.heartTeam === clubFor(team));
  const captainItems = (excludeId: string | null | undefined, team?: string) =>
    members
      .filter((m) => m.userId !== excludeId && fitsTeam(m.userId, team))
      .map((m) => ({
        value: m.userId!,
        label: `#${m.arrivalOrder} ${m.userName}`,
      }));

  const base = `/partidas/${matchId}`;
  const steps = buildMatchSteps(matchId, match?.status, "capitaes", {
    captainsLabel: "Capitães & moeda",
  });

  if (!match || !unlocked) {
    return <LoadingScreen variant="plain" />;
  }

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

  const captainsEditable = match.status === "ATTENDANCE";
  const readonlyMessage = matchReadonlyMessage(match.status);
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
        description={
          isBavi
            ? "No BaVi, cada capitão precisa ter o respectivo clube como time do coração."
            : "Escolha os capitães na lista de presença e sorteie quem começa o bate."
        }
      />
      {readonlyMessage && (
        <p className="mt-3 rounded-lg bg-baba-yellow/25 px-3 py-2 text-sm font-semibold text-baba-blue-deep">
          {readonlyMessage}
        </p>
      )}
      {!captainsEditable && !readonlyMessage && (
        <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm font-semibold">
          Capitães e moeda só podem ser alterados com a presença aberta.
        </p>
      )}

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
              items={captainItems(match?.yellowCaptainId, match?.blueTeamColor)}
              value={match?.blueCaptainId ?? null}
              staleLabel={fitsTeam(match?.blueCaptainId, match?.blueTeamColor) ? undefined : `${match?.blueCaptainName ?? "Capitão"} (fora do time)`}
              disabled={!captainsEditable}
              onChange={(value) =>
                updateCaptains.mutate({
                  blueCaptainId: value,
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
              items={captainItems(match?.blueCaptainId, match?.yellowTeamColor)}
              value={match?.yellowCaptainId ?? null}
              staleLabel={fitsTeam(match?.yellowCaptainId, match?.yellowTeamColor) ? undefined : `${match?.yellowCaptainName ?? "Capitão"} (fora do time)`}
              disabled={!captainsEditable}
              onChange={(value) =>
                updateCaptains.mutate({
                  yellowCaptainId: value,
                })
              }
            />
          </CardContent>
        </Card>
      </div>

      <div className="mt-8">
        <CoinToss
          blueLabel={teamName(match?.blueTeamColor, "Azul")}
          yellowLabel={teamName(match?.yellowTeamColor, "Amarelo")}
          winnerTeam={match?.firstPickTeam ?? null}
          blueTeamColor={match?.blueTeamColor ?? "BLUE"}
          yellowTeamColor={match?.yellowTeamColor ?? "YELLOW"}
          disabled={
            !captainsEditable ||
            !match?.blueCaptainId ||
            !match?.yellowCaptainId
          }
          onToss={async () => {
            const state = await apiCoinToss(accessToken!, matchId);
            void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
            return { firstPickTeam: state.firstPickTeam };
          }}
        />
      </div>

      <Button
        type="button"
        className="mt-8 min-h-11 w-full cursor-pointer font-extrabold md:w-auto"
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
  staleLabel,
  disabled,
  onChange,
}: {
  staleLabel?: string;
  label: string;
  items: { value: string; label: string }[];
  value: string | null;
  disabled?: boolean;
  onChange: (value: string | null) => void;
}) {
  const options = value
    ? [{ value: NO_CAPTAIN, label: "Remover capitão" }, ...items]
    : items;
  const labels =
    value && staleLabel ? [...options, { value, label: staleLabel }] : options;
  return (
    <Select
      items={labels}
      value={value}
      disabled={disabled || options.length === 0}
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
