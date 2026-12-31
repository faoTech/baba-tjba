"use client";

import { matchStatusLabel } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { BaviMatchup, isBaviMatchup } from "@/components/bavi/bavi-teams";
import { GoalkeeperPicker } from "@/components/goalkeeper-picker";
import { LoadingScreen } from "@/components/loading-screen";
import { MatchBackLink } from "@/components/match-back-link";
import { MatchStepper } from "@/components/match-stepper";
import { buildMatchSteps } from "@/lib/match-steps";
import {
  canEditMatchDetails,
  isMatchScoreboardOpen,
  matchReadonlyMessage,
} from "@/lib/match-status";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMatchRealtime } from "@/hooks/use-match-realtime";
import { usePickingRedirect } from "@/hooks/use-picking-redirect";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { cn } from "@/lib/utils";
import {
  ApiError,
  apiGetMatch,
  apiGetScoreboard,
  apiListUsers,
  apiTidesMonth,
  apiUpdateMatch,
  type TideEvent,
} from "@/lib/api";

export default function PartidaDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();
  useMatchRealtime(matchId, ready && Boolean(accessToken));

  const [refereeName, setRefereeName] = useState("");
  const [goalkeeperIds, setGoalkeeperIds] = useState<string[]>([]);
  const [officialsOpen, setOfficialsOpen] = useState(false);

  const matchQuery = useQuery({
    queryKey: ["match", matchId],
    enabled: ready && Boolean(accessToken && matchId),
    queryFn: () => apiGetMatch(accessToken!, matchId),
  });
  usePickingRedirect(matchId, matchQuery.data?.status);

  const isBavi = isBaviMatchup(
    matchQuery.data?.blueTeamColor,
    matchQuery.data?.yellowTeamColor,
  );
  const scoreQuery = useQuery({
    queryKey: ["scoreboard", matchId],
    enabled:
      isBavi &&
      Boolean(accessToken) &&
      isMatchScoreboardOpen(matchQuery.data?.status),
    queryFn: () => apiGetScoreboard(accessToken!, matchId),
  });

  const usersQuery = useQuery({
    queryKey: ["users"],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiListUsers(accessToken!),
  });

  useEffect(() => {
    if (!matchQuery.data) return;
    setRefereeName(matchQuery.data.refereeName ?? "");
    setGoalkeeperIds((matchQuery.data.goalkeepers ?? []).map((gk) => gk.id));
  }, [matchQuery.data]);

  const matchParts = matchQuery.data
    ? bahiaDateParts(matchQuery.data.startsAt)
    : null;
  const tidesQuery = useQuery({
    queryKey: ["tides-month", matchParts?.month],
    enabled: ready && Boolean(accessToken && matchParts),
    queryFn: () => apiTidesMonth(accessToken!, matchParts!.month),
  });
  const matchTideDay =
    tidesQuery.data?.year === matchParts?.year
      ? tidesQuery.data?.days.find((d) => d.day === matchParts?.day)
      : undefined;
  const matchMinutes = matchQuery.data
    ? bahiaTimeMinutes(matchQuery.data.startsAt)
    : null;
  const nearestHighTide =
    matchTideDay && matchMinutes != null
      ? nearestTideEvent(matchTideDay.events, "HIGH", matchMinutes)
      : undefined;
  const nearestLowTide =
    matchTideDay && matchMinutes != null
      ? nearestTideEvent(matchTideDay.events, "LOW", matchMinutes)
      : undefined;

  const officialsMutation = useMutation({
    mutationFn: () =>
      apiUpdateMatch(accessToken!, matchId, {
        refereeName: refereeName.trim() || null,
        goalkeeperIds,
      }),
    onSuccess: () => {
      toast.success("Juiz e goleiros salvos");
      setOfficialsOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
    },
    onError: (e) =>
      toast.error(
        e instanceof ApiError ? e.message : "Falha ao salvar juiz e goleiros",
      ),
  });

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const match = matchQuery.data;
  const base = `/partidas/${matchId}`;
  const detailsEditable = canEditMatchDetails(match?.status);
  const readonlyMessage = matchReadonlyMessage(match?.status);
  const goalkeeperOptions = (usersQuery.data ?? [])
    .filter(
      (u) =>
        u.active &&
        (u.accountStatus ?? "ACTIVE") === "ACTIVE" &&
        u.role === "GOLEIRO",
    )
    .map((u) => ({ id: u.id, name: u.name }));
  const steps = buildMatchSteps(matchId, match?.status, "informacao");

  return (
    <AppShell>
      <MatchBackLink href="/partidas" label="Partidas" />

      {match && (
        <>
          <div className="mt-3">
            <MatchStepper steps={steps} />
          </div>
          <PageHeader
            className="mt-3"
            title={match.title || (match.type === "BAVI" ? "BaVi" : "Baba TJBA")}
            actions={
              isDiretoria ? (
                <Link
                  href={`${base}/banner`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "min-h-10 cursor-pointer border-baba-yellow bg-baba-yellow/20 font-extrabold text-baba-blue-deep",
                  )}
                >
                  Banner WhatsApp
                </Link>
              ) : undefined
            }
          />
          {readonlyMessage && (
            <p className="mt-3 rounded-lg bg-baba-yellow/25 px-3 py-2 text-sm font-semibold text-baba-blue-deep">
              {readonlyMessage}
            </p>
          )}
          {isBavi && (
            <BaviMatchup
              className="mt-3"
              left={{
                club: match.blueTeamColor,
                detail: match.blueCaptainName && `Cap. ${match.blueCaptainName}`,
              }}
              right={{
                club: match.yellowTeamColor,
                detail:
                  match.yellowCaptainName && `Cap. ${match.yellowCaptainName}`,
              }}
              center={
                scoreQuery.data
                  ? `${scoreQuery.data.blueScore} × ${scoreQuery.data.yellowScore}`
                  : "×"
              }
            />
          )}
          <Card className="mt-4 border-2 border-baba-blue/15">
            <CardHeader className="grid-cols-[1fr_auto] items-center pb-2">
              <CardTitle className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
                Informações
              </CardTitle>
              {isDiretoria && detailsEditable && (
                <button
                  type="button"
                  aria-label="Editar juiz e goleiros"
                  title="Editar juiz e goleiros"
                  onClick={() => {
                    setRefereeName(match.refereeName ?? "");
                    setGoalkeeperIds(
                      (match.goalkeepers ?? []).map((gk) => gk.id),
                    );
                    setOfficialsOpen(true);
                  }}
                  className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-baba-blue"
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 pt-0 sm:grid-cols-2">
              <InfoItem label="Data" value={formatMatchWhen(match.startsAt)} />
              <InfoItem label="Local" value={match.location} />
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">
                  Etapa
                </p>
                <Badge
                  className={`mt-1 font-extrabold ${
                    match.status === "LIVE"
                      ? "bg-emerald-600 text-white"
                      : match.status === "FINALIZED"
                        ? "bg-baba-yellow text-baba-blue-deep"
                        : "bg-baba-blue text-white"
                  }`}
                >
                  {matchStatusLabel(match.status)}
                </Badge>
              </div>
              {!isBavi &&
                (match.blueCaptainName || match.yellowCaptainName) && (
                  <InfoItem
                    label="Capitães"
                    value={`${match.blueCaptainName ?? "—"} × ${match.yellowCaptainName ?? "—"}`}
                  />
                )}
              <InfoItem
                label="Juiz"
                value={match.refereeName?.trim() || "—"}
              />
              <InfoItem
                label="Goleiros"
                value={
                  (match.goalkeepers ?? []).length > 0
                    ? (match.goalkeepers ?? []).map((gk) => gk.name).join(", ")
                    : "—"
                }
              />
            </CardContent>
          </Card>
          {matchTideDay && (nearestHighTide || nearestLowTide) && (
            <Card className="mt-3 border-2 border-baba-blue/15">
              <CardHeader className="grid-cols-[1fr_auto] items-baseline pb-2">
                <CardTitle className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
                  Marés próximas · Piatã
                </CardTitle>
                <Link
                  href="/mares"
                  className="cursor-pointer text-sm font-bold text-baba-blue underline underline-offset-2 hover:opacity-80"
                >
                  Ver marés
                </Link>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid grid-cols-2 gap-2">
                  {nearestHighTide && (
                    <div className="rounded-lg bg-baba-blue px-3 py-2 text-white">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide">
                        Alta
                      </p>
                      <p className="text-lg font-extrabold leading-tight">
                        {nearestHighTide.time}
                      </p>
                      <p className="text-xs font-semibold opacity-90">
                        {nearestHighTide.level.toFixed(2)} m
                      </p>
                    </div>
                  )}
                  {nearestLowTide && (
                    <div className="rounded-lg bg-baba-yellow px-3 py-2 text-baba-blue-deep">
                      <p className="text-[10px] font-extrabold uppercase tracking-wide">
                        Baixa
                      </p>
                      <p className="text-lg font-extrabold leading-tight">
                        {nearestLowTide.time}
                      </p>
                      <p className="text-xs font-semibold opacity-90">
                        {nearestLowTide.level.toFixed(2)} m
                      </p>
                    </div>
                  )}
                </div>
                {matchTideDay.babaHint && (
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                    {matchTideDay.babaHint}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      <Sheet
        open={officialsOpen}
        onOpenChange={(open) => {
          if (!open && !officialsMutation.isPending) setOfficialsOpen(false);
        }}
      >
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Juiz e goleiros</SheetTitle>
            <SheetDescription>
              Atualize o juiz e os goleiros desta partida.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="edit-referee" className="text-xs font-bold">
                Juiz
              </label>
              <Input
                id="edit-referee"
                className="min-h-11 font-semibold"
                maxLength={120}
                value={refereeName}
                onChange={(e) => setRefereeName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold">Goleiros</p>
              <GoalkeeperPicker
                options={goalkeeperOptions}
                value={goalkeeperIds}
                onChange={setGoalkeeperIds}
              />
            </div>
          </div>
          <SheetFooter className="flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 cursor-pointer font-extrabold"
              disabled={officialsMutation.isPending}
              onClick={() => setOfficialsOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1 cursor-pointer font-extrabold"
              disabled={officialsMutation.isPending}
              onClick={() => officialsMutation.mutate()}
            >
              {officialsMutation.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-baba-ink">{value}</p>
    </div>
  );
}

function formatMatchWhen(iso: string) {
  const date = new Date(iso);
  const weekday = date.toLocaleDateString("pt-BR", {
    timeZone: "America/Bahia",
    weekday: "long",
  });
  const day = date.toLocaleDateString("pt-BR", {
    timeZone: "America/Bahia",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("pt-BR", {
    timeZone: "America/Bahia",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day} · ${time}`;
}

function bahiaDateParts(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bahia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return { year: get("year"), month: get("month"), day: get("day") };
}

function bahiaTimeMinutes(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Bahia",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return get("hour") * 60 + get("minute");
}

function nearestTideEvent(
  events: TideEvent[],
  kind: TideEvent["kind"],
  matchMinutes: number,
) {
  return events
    .filter((event) => event.kind === kind)
    .slice()
    .sort((a, b) => {
      const deltaA = Math.abs(a.hour * 60 + a.minute - matchMinutes);
      const deltaB = Math.abs(b.hour * 60 + b.minute - matchMinutes);
      return deltaA - deltaB;
    })[0];
}
