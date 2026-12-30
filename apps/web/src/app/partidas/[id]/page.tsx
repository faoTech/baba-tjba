"use client";

import {
  matchStatusLabel,
  PlayerPosition,
  POSITION_LABELS_PT,
} from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { BaviMatchup, ClubCrest, isBaviMatchup } from "@/components/bavi/bavi-teams";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { Badge } from "@/components/ui/badge";
import { MatchStepper } from "@/components/match-stepper";
import { buildMatchSteps } from "@/lib/match-steps";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { cn } from "@/lib/utils";
import {
  ApiError,
  apiAddGuestAttendance,
  apiAddMemberAttendance,
  apiGetMatch,
  apiListAttendance,
  apiListUsers,
  apiGetScoreboard,
  apiOpenAttendance,
  apiRefreshAttendanceEligibility,
  apiRemoveAttendance,
  apiTidesMonth,
  apiUpdateGuestFee,
} from "@/lib/api";
import {
  GUEST_FEE_STATUS_LABEL,
  feeStatusClass,
} from "@/lib/finance-labels";
import { centsToInput, formatBRL, inputToCents } from "@/lib/money";

function arrivalTime(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    timeZone: "America/Bahia",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PartidaDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();

  const [memberId, setMemberId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [broughtById, setBroughtById] = useState("");
  const [guestFeeDrafts, setGuestFeeDrafts] = useState<Record<string, string>>(
    {},
  );

  const matchQuery = useQuery({
    queryKey: ["match", matchId],
    enabled: ready && Boolean(accessToken && matchId),
    queryFn: () => apiGetMatch(accessToken!, matchId),
  });

  const isBavi = isBaviMatchup(
    matchQuery.data?.blueTeamColor,
    matchQuery.data?.yellowTeamColor,
  );
  const scoreQuery = useQuery({
    queryKey: ["scoreboard", matchId],
    enabled:
      isBavi &&
      Boolean(accessToken) &&
      (matchQuery.data?.status === "LIVE" || matchQuery.data?.status === "FINISHED"),
    queryFn: () => apiGetScoreboard(accessToken!, matchId),
  });

  const attendanceQuery = useQuery({
    queryKey: ["attendance", matchId],
    enabled: ready && Boolean(accessToken && matchId),
    queryFn: () => apiListAttendance(accessToken!, matchId),
  });

  const usersQuery = useQuery({
    queryKey: ["users"],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiListUsers(accessToken!),
  });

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

  const presentUserIds = useMemo(
    () =>
      new Set(
        (attendanceQuery.data ?? [])
          .filter((a) => a.userId)
          .map((a) => a.userId as string),
      ),
    [attendanceQuery.data],
  );

  const memberItems = useMemo(
    () =>
      (usersQuery.data ?? [])
        .filter(
          (u) =>
            u.active &&
            (u.accountStatus ?? "ACTIVE") === "ACTIVE" &&
            !presentUserIds.has(u.id),
        )
        .map((u) => ({
          value: u.id,
          label: `${u.name} (${u.role})`,
        })),
    [usersQuery.data, presentUserIds],
  );

  const broughtByItems = useMemo(
    () =>
      (usersQuery.data ?? [])
        .filter(
          (u) =>
            u.active &&
            (u.accountStatus ?? "ACTIVE") === "ACTIVE" &&
            ["ASSOCIADO", "DIRETORIA"].includes(u.role),
        )
        .map((u) => ({
          value: u.id,
          label: u.name,
        })),
    [usersQuery.data],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["attendance", matchId] });
    void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
  };

  const openMutation = useMutation({
    mutationFn: () => apiOpenAttendance(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Presença aberta");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao abrir presença"),
  });

  const addMemberMutation = useMutation({
    mutationFn: () => apiAddMemberAttendance(accessToken!, matchId, memberId),
    onSuccess: () => {
      toast.success("Jogador adicionado");
      setMemberId("");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao adicionar"),
  });

  const addGuestMutation = useMutation({
    mutationFn: () =>
      apiAddGuestAttendance(accessToken!, matchId, {
        name: guestName,
        broughtByUserId: broughtById,
      }),
    onSuccess: () => {
      toast.success("Convidado adicionado");
      setGuestName("");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao adicionar convidado"),
  });

  const refreshMutation = useMutation({
    mutationFn: () => apiRefreshAttendanceEligibility(accessToken!, matchId),
    onSuccess: () => {
      toast.success("Elegibilidade atualizada");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao atualizar"),
  });

  const removeMutation = useMutation({
    mutationFn: (attendanceId: string) =>
      apiRemoveAttendance(accessToken!, matchId, attendanceId),
    onSuccess: () => {
      toast.success("Removido da presença");
      invalidate();
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao remover"),
  });

  const guestFeeMutation = useMutation({
    mutationFn: (payload: {
      attendanceId: string;
      status: "PENDING" | "PAID" | "EXEMPT";
      amountCents?: number;
    }) =>
      apiUpdateGuestFee(accessToken!, matchId, payload.attendanceId, {
        status: payload.status,
        amountCents: payload.amountCents,
      }),
    onSuccess: () => {
      toast.success("Taxa do convidado atualizada");
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["finance-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-guest-fees"] });
    },
    onError: (e) =>
      toast.error(
        e instanceof ApiError ? e.message : "Falha ao atualizar taxa",
      ),
  });

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const match = matchQuery.data;
  const attendance = attendanceQuery.data ?? [];
  const base = `/partidas/${matchId}`;
  const listOpen = Boolean(match && match.status !== "DRAFT");
  const steps = buildMatchSteps(matchId, match?.status, "presenca");

  return (
    <AppShell>
      <Link
        href="/partidas"
        className="inline-flex items-center gap-1 text-sm font-bold text-baba-blue underline-offset-2 hover:underline"
      >
        <ChevronLeft className="size-4" />
        Partidas
      </Link>

      {match && (
        <>
          <div className="mt-3">
            <MatchStepper steps={steps} />
          </div>
          <PageHeader
            className="mt-3"
            title={match.title || (match.type === "BAVI" ? "BaVi" : "Baba TJBA")}
            description={`${new Date(match.startsAt).toLocaleString("pt-BR")} · ${match.location}`}
          />
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Status{" "}
            <strong className="text-baba-ink">
              {matchStatusLabel(match.status)}
            </strong>
          </p>
          {isBavi && (
            <BaviMatchup
              className="mt-3"
              left={{
                club: match.blueTeamColor,
                detail: match.blueCaptainName && `Cap. ${match.blueCaptainName}`,
              }}
              right={{
                club: match.yellowTeamColor,
                detail: match.yellowCaptainName && `Cap. ${match.yellowCaptainName}`,
              }}
              center={
                scoreQuery.data
                  ? `${scoreQuery.data.blueScore} × ${scoreQuery.data.yellowScore}`
                  : "×"
              }
            />
          )}
          {!isBavi && (match.blueCaptainName || match.yellowCaptainName) && (
            <p className="mt-1 text-xs font-medium text-muted-foreground">
              Capitães: {match.blueCaptainName ?? "—"} ×{" "}
              {match.yellowCaptainName ?? "—"}
            </p>
          )}
          {matchTideDay && (
            <Card className="mt-3 border-2 border-baba-blue/15">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
                  Marés do dia · Piatã
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex flex-wrap gap-2">
                  {matchTideDay.events.map((event) => (
                    <span
                      key={event.time}
                      className={`rounded-md px-2 py-1 text-xs font-extrabold ${
                        event.kind === "HIGH"
                          ? "bg-baba-blue text-white"
                          : "bg-baba-yellow text-baba-blue-deep"
                      }`}
                    >
                      {event.kind === "HIGH" ? "Alta" : "Baixa"} {event.time} ·{" "}
                      {event.level.toFixed(2)} m
                    </span>
                  ))}
                </div>
                {matchTideDay.babaHint && (
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                    {matchTideDay.babaHint}
                  </p>
                )}
                <Link
                  href="/mares"
                  className="mt-2 inline-block text-xs font-bold text-baba-blue underline-offset-2 hover:underline"
                >
                  Ver tábua do mês
                </Link>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {isDiretoria && match?.status === "DRAFT" && (
          <Button
            type="button"
            size="sm"
            className="min-h-10 cursor-pointer font-extrabold"
            onClick={() => openMutation.mutate()}
          >
            Abrir presença
          </Button>
        )}
        {isDiretoria && match?.status === "ATTENDANCE" && (
          <Link
            href={`${base}/capitaes`}
            className={cn(
              buttonVariants({ size: "sm" }),
              "min-h-10 cursor-pointer bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90",
            )}
          >
            Capitães e moeda
          </Link>
        )}
        {(match?.status === "PICKING" ||
          match?.status === "LIVE" ||
          match?.status === "FINISHED") && (
          <Link
            href={`${base}/escalacao`}
            className={cn(
              buttonVariants({ size: "sm" }),
              "min-h-10 font-extrabold",
            )}
          >
            {match.status === "PICKING" ? "Acompanhar bate" : "Ver escalação"}
          </Link>
        )}
        {(match?.status === "LIVE" || match?.status === "FINISHED") && (
          <Link
            href={`${base}/jogo`}
            className={cn(buttonVariants({ size: "sm" }), "min-h-10 font-extrabold")}
          >
            Placar / eventos
          </Link>
        )}
        {isDiretoria && (
          <Link
            href={`${base}/banner`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-10 cursor-pointer border-baba-yellow bg-baba-yellow/20 font-extrabold text-baba-blue-deep",
            )}
          >
            Banner WhatsApp
          </Link>
        )}
      </div>

      {isDiretoria && !listOpen && match && (
        <Card className="mt-6 border-2 border-baba-blue/20">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
              Lista ainda fechada
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-semibold text-muted-foreground">
              A lista abre quando a diretoria liberar a presença.
            </p>
          </CardContent>
        </Card>
      )}

      {isDiretoria && listOpen && (
        <Card className="mt-6 border-2 border-baba-blue/20">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
              Adicionar à presença
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-10 w-full cursor-pointer border-baba-blue font-extrabold text-baba-blue sm:w-auto"
              onClick={() => refreshMutation.mutate()}
            >
              Recalcular elegibilidade
            </Button>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                items={memberItems}
                value={memberId || null}
                onValueChange={(value) =>
                  setMemberId(typeof value === "string" ? value : "")
                }
              >
                <SelectTrigger className="min-h-10 w-full flex-1 font-semibold">
                  <SelectValue placeholder="Associado / goleiro" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {memberItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                disabled={!memberId || addMemberMutation.isPending}
                onClick={() => addMemberMutation.mutate()}
                className="min-h-10 cursor-pointer font-extrabold"
              >
                Adicionar
              </Button>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <Input
                placeholder="Nome do convidado"
                className="min-h-10 font-semibold sm:col-span-1"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
              <Select
                items={broughtByItems}
                value={broughtById || null}
                onValueChange={(value) =>
                  setBroughtById(typeof value === "string" ? value : "")
                }
              >
                <SelectTrigger className="min-h-10 w-full font-semibold sm:col-span-1">
                  <SelectValue placeholder="Levado por…" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {broughtByItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                disabled={
                  !guestName || !broughtById || addGuestMutation.isPending
                }
                onClick={() => addGuestMutation.mutate()}
                className="min-h-10 cursor-pointer bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
              >
                Convidado
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <section className="mt-6">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
          Lista de presença ({attendance.length})
        </h2>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Associados primeiro, depois convidados; em cada grupo, pela ordem de
          chegada.
        </p>
        <ul className="mt-3 space-y-2">
          {attendance.map((row) => (
            <li
              key={row.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                row.eligible
                  ? "bg-card ring-1 ring-baba-blue/15"
                  : "bg-red-50 ring-1 ring-red-200"
              }`}
            >
              <div>
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-baba-blue text-xs font-extrabold text-white">
                  {row.arrivalOrder}
                </span>
                {row.kind === "GUEST" ? (
                  <>
                    {row.guestName}{" "}
                    <span className="text-xs font-bold text-muted-foreground">
                      (convidado · {row.broughtByName})
                    </span>
                  </>
                ) : (
                  <>
                    {row.userName}{" "}
                    <span className="text-xs font-bold text-muted-foreground">
                      ({row.userRole})
                    </span>
                  </>
                )}
                <p className="ml-8 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
                  {isDiretoria ? (
                    <Link
                      href={
                        row.kind === "MEMBER" && row.userId
                          ? `/financeiro/associados/${row.userId}`
                          : "/financeiro"
                      }
                      aria-label={`${row.eligible ? "Elegível" : "Não elegível"}: abrir financeiro de ${
                        row.kind === "GUEST" ? row.guestName : row.userName
                      }`}
                      className={`inline-flex min-h-11 cursor-pointer items-center rounded-md px-2 font-extrabold underline underline-offset-2 ${
                        row.eligible
                          ? "text-baba-blue"
                          : "text-red-800"
                      }`}
                    >
                      {row.eligible ? "Elegível" : "Não elegível"}
                    </Link>
                  ) : (
                    <span
                      className={`font-extrabold ${
                        row.eligible ? "text-baba-blue" : "text-red-800"
                      }`}
                    >
                      {row.eligible ? "Elegível" : "Não elegível"}
                    </span>
                  )}
                  {isBavi && row.heartTeam && (
                    <ClubCrest club={row.heartTeam} size={16} />
                  )}
                  {(row.positions ?? []).length > 0 && (
                    <span>
                      {(row.positions ?? [])
                        .map(
                          (p) =>
                            POSITION_LABELS_PT[p as PlayerPosition] ?? p,
                        )
                        .join(" · ")}
                    </span>
                  )}
                  <span>Chegada {arrivalTime(row.arrivedAt)}</span>
                </p>
                {row.kind === "GUEST" && (
                  <div className="ml-8 mt-2 flex flex-wrap items-center gap-2">
                    <Badge
                      className={feeStatusClass(row.guestFeeStatus ?? "PENDING")}
                    >
                      Taxa{" "}
                      {GUEST_FEE_STATUS_LABEL[row.guestFeeStatus ?? "PENDING"]}
                    </Badge>
                    <span className="text-xs font-bold">
                      {row.guestFeeStatus === "EXEMPT"
                        ? "Isento"
                        : formatBRL(row.guestFeeAmountCents)}
                    </span>
                  </div>
                )}
                {isDiretoria && row.kind === "GUEST" && (
                  <div className="ml-8 mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      inputMode="decimal"
                      className="min-h-11 w-full font-semibold sm:w-28"
                      value={
                        guestFeeDrafts[row.id] ??
                        centsToInput(row.guestFeeAmountCents)
                      }
                      onChange={(event) =>
                        setGuestFeeDrafts((current) => ({
                          ...current,
                          [row.id]: event.target.value,
                        }))
                      }
                      placeholder="R$"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        className="min-h-11 font-extrabold"
                        disabled={guestFeeMutation.isPending}
                        onClick={() => {
                          const amountCents = inputToCents(
                            guestFeeDrafts[row.id] ??
                              centsToInput(row.guestFeeAmountCents),
                          );
                          guestFeeMutation.mutate({
                            attendanceId: row.id,
                            status: "PAID",
                            amountCents: amountCents ?? undefined,
                          });
                        }}
                      >
                        Pago
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 font-extrabold"
                        disabled={guestFeeMutation.isPending}
                        onClick={() =>
                          guestFeeMutation.mutate({
                            attendanceId: row.id,
                            status: "EXEMPT",
                          })
                        }
                      >
                        Isentar
                      </Button>
                      {row.guestFeeStatus !== "PENDING" && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="min-h-11 font-extrabold"
                          disabled={guestFeeMutation.isPending}
                          onClick={() =>
                            guestFeeMutation.mutate({
                              attendanceId: row.id,
                              status: "PENDING",
                              amountCents:
                                inputToCents(
                                  guestFeeDrafts[row.id] ??
                                    centsToInput(row.guestFeeAmountCents),
                                ) ?? undefined,
                            })
                          }
                        >
                          Pendente
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {isDiretoria && listOpen && (
                <button
                  type="button"
                  onClick={() => removeMutation.mutate(row.id)}
                  className="cursor-pointer text-xs font-bold text-red-700 underline"
                >
                  Remover
                </button>
              )}
            </li>
          ))}
          {attendance.length === 0 && (
            <li className="mt-3">
              <EmptyState
                title="Lista vazia"
                description={
                  listOpen
                    ? "Ninguém na presença ainda."
                    : "A lista abre quando a diretoria liberar a presença."
                }
              />
            </li>
          )}
        </ul>
      </section>
    </AppShell>
  );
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
