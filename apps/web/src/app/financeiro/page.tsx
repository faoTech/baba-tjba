"use client";

import { FeeStatus, UserRole } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { FeePaymentSheet } from "@/components/finance/fee-payment-sheet";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiFinanceGuestFees,
  apiFinanceMe,
  apiFinanceMembers,
  apiFinanceMembersOutside,
  apiFinanceSettings,
  apiFinanceSummary,
  apiUpdateFinanceSettings,
  apiUpsertFee,
  type FinanceMemberRow,
} from "@/lib/api";
import {
  ACCOUNT_STATUS_LABEL,
  FEE_STATUS_LABEL,
  GUEST_FEE_STATUS_LABEL,
  ROLE_LABEL,
  accountStatusClass,
  feeStatusClass,
} from "@/lib/finance-labels";
import {
  centsToInput,
  competenceLabel,
  formatBRL,
  inputToCents,
  shiftCompetence,
} from "@/lib/money";

const FILTERS = [
  { id: "ALL", label: "Todos" },
  { id: "PENDING", label: "Pendentes" },
  { id: "PAID", label: "Pagos" },
  { id: "OVERDUE", label: "Atrasados" },
] as const;

export default function FinanceiroPage() {
  const router = useRouter();
  const { ready, accessToken, user } = useRequireAuth();
  const queryClient = useQueryClient();
  const isDiretoria = user?.role === UserRole.DIRETORIA;
  const now = useMemo(() => new Date(), []);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("ALL");
  const [selected, setSelected] = useState<FinanceMemberRow | null>(null);
  const [memberFeeInput, setMemberFeeInput] = useState("");
  const [guestFeeInput, setGuestFeeInput] = useState("");

  const mineQuery = useQuery({
    queryKey: ["finance-me"],
    enabled: ready && Boolean(accessToken) && !isDiretoria,
    queryFn: () => apiFinanceMe(accessToken!),
  });

  const settingsQuery = useQuery({
    queryKey: ["finance-settings"],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiFinanceSettings(accessToken!),
  });

  const summaryQuery = useQuery({
    queryKey: ["finance-summary", year, month],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiFinanceSummary(accessToken!, year, month),
  });

  const membersQuery = useQuery({
    queryKey: ["finance-members", year, month, query, filter],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () =>
      apiFinanceMembers(accessToken!, {
        year,
        month,
        q: query.trim() || undefined,
        status: filter === "ALL" ? undefined : filter,
      }),
  });

  const outsideQuery = useQuery({
    queryKey: ["finance-members-outside", year, month, query],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () =>
      apiFinanceMembersOutside(accessToken!, {
        year,
        month,
        q: query.trim() || undefined,
      }),
  });

  const guestsQuery = useQuery({
    queryKey: ["finance-guest-fees", year, month],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiFinanceGuestFees(accessToken!, year, month),
  });

  const invalidateFinance = () => {
    void queryClient.invalidateQueries({ queryKey: ["finance-summary"] });
    void queryClient.invalidateQueries({ queryKey: ["finance-members"] });
    void queryClient.invalidateQueries({ queryKey: ["finance-members-outside"] });
    void queryClient.invalidateQueries({ queryKey: ["finance-guest-fees"] });
    void queryClient.invalidateQueries({ queryKey: ["finance-member"] });
    void queryClient.invalidateQueries({ queryKey: ["finance-me"] });
  };

  const settingsMutation = useMutation({
    mutationFn: () => {
      const memberFeeCents = inputToCents(memberFeeInput);
      const guestFeeCents = inputToCents(guestFeeInput);
      if (memberFeeCents == null || guestFeeCents == null) {
        throw new Error("Informe os dois valores padrão.");
      }
      return apiUpdateFinanceSettings(accessToken!, {
        memberFeeCents,
        guestFeeCents,
      });
    },
    onSuccess: () => {
      toast.success("Valores padrão atualizados");
      void queryClient.invalidateQueries({ queryKey: ["finance-settings"] });
      invalidateFinance();
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao salvar valores",
      );
    },
  });

  const payMutation = useMutation({
    mutationFn: (values: {
      userId: string;
      status: "PAID" | "PENDING" | "OVERDUE";
      amountCents?: number;
      paidAt?: string;
      notes?: string;
    }) =>
      apiUpsertFee(accessToken!, {
        userId: values.userId,
        year,
        month,
        status: values.status,
        amountCents: values.amountCents,
        paidAt: values.paidAt,
        notes: values.notes,
      }),
    onSuccess: () => {
      toast.success("Mensalidade atualizada");
      setSelected(null);
      invalidateFinance();
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao atualizar",
      );
    },
  });

  useEffect(() => {
    const settings = settingsQuery.data;
    if (!settings) return;
    setMemberFeeInput(centsToInput(settings.memberFeeCents));
    setGuestFeeInput(centsToInput(settings.guestFeeCents));
  }, [settingsQuery.data]);

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  if (!isDiretoria) {
    const eligibility = mineQuery.data?.eligibility;
    return (
      <AppShell>
        <PageHeader
          title="Financeiro"
          description="Acompanhe sua mensalidade."
        />
        <Card className="mt-6 border-2 border-baba-blue/15">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
              Seu status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {eligibility && (
              <>
                <Badge className={feeStatusClass(eligibility.status ?? "PENDING")}>
                  {eligibility.eligible ? "Elegível para jogar" : "Não elegível"}
                </Badge>
                <p className="mt-2 text-sm font-medium">{eligibility.reason}</p>
              </>
            )}
            <ul className="mt-4 space-y-2">
              {(mineQuery.data?.fees ?? []).slice(0, 6).map((fee) => (
                <li
                  key={fee.id}
                  className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm font-semibold"
                >
                  <span>
                    {String(fee.month).padStart(2, "0")}/{fee.year}
                  </span>
                  <span>
                    {FEE_STATUS_LABEL[fee.status]} · {formatBRL(fee.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const settings = settingsQuery.data;
  const summary = summaryQuery.data;
  const members = membersQuery.data ?? [];
  const outsideMembers = outsideQuery.data ?? [];
  const guests = guestsQuery.data ?? [];
  const settingsEmpty =
    (settings?.memberFeeCents ?? 0) === 0 && (settings?.guestFeeCents ?? 0) === 0;

  return (
    <AppShell wide>
      <PageHeader
        title="Financeiro"
        description="Mensalidades, convidados e total recebido no mês."
      />

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="min-h-11 min-w-11"
          onClick={() => {
            const next = shiftCompetence(year, month, -1);
            setYear(next.year);
            setMonth(next.month);
          }}
          aria-label="Mês anterior"
        >
          <ChevronLeft />
        </Button>
        <p className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
          {competenceLabel(year, month)}
        </p>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="min-h-11 min-w-11"
          onClick={() => {
            const next = shiftCompetence(year, month, 1);
            setYear(next.year);
            setMonth(next.month);
          }}
          aria-label="Próximo mês"
        >
          <ChevronRight />
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label="Total recebido"
          value={formatBRL(summary?.totalReceivedCents ?? 0)}
        />
        <SummaryCard
          label="Mensalidades"
          value={formatBRL(summary?.membersReceivedCents ?? 0)}
          hint={`${summary?.membersPaid ?? 0} pagos`}
        />
        <SummaryCard
          label="Convidados"
          value={formatBRL(summary?.guestsReceivedCents ?? 0)}
          hint={`${summary?.guestsPaid ?? 0} pagos`}
        />
        <SummaryCard
          label="Pendências"
          value={String(
            (summary?.membersPending ?? 0) +
              (summary?.membersOverdue ?? 0) +
              (summary?.guestsPending ?? 0),
          )}
          hint={`${summary?.membersOverdue ?? 0} atrasados`}
        />
      </div>

      {(settingsEmpty || (summary?.membersPaidWithoutAmount ?? 0) > 0) && (
        <p className="mt-3 text-sm font-semibold text-baba-blue">
          {settingsEmpty
            ? "Configure os valores padrão antes de lançar pagamentos."
            : `${summary?.membersPaidWithoutAmount} mensalidade(s) paga(s) ainda sem valor informado.`}
        </p>
      )}

      <Card className="mt-6 border-2 border-baba-blue/15">
        <CardHeader>
          <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
            Valores padrão
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div className="space-y-2">
            <Label htmlFor="member-fee">Mensalidade (R$)</Label>
            <Input
              id="member-fee"
              inputMode="decimal"
              className="min-h-11 font-semibold"
              value={memberFeeInput}
              onChange={(event) => setMemberFeeInput(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guest-fee">Convidado (R$)</Label>
            <Input
              id="guest-fee"
              inputMode="decimal"
              className="min-h-11 font-semibold"
              value={guestFeeInput}
              onChange={(event) => setGuestFeeInput(event.target.value)}
            />
          </div>
          <Button
            type="button"
            className="min-h-11 self-end font-extrabold"
            disabled={settingsMutation.isPending}
            onClick={() => settingsMutation.mutate()}
          >
            Salvar
          </Button>
        </CardContent>
      </Card>

      <section className="mt-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
            Associados e sócios
          </h2>
          <Input
            className="min-h-11 font-semibold md:max-w-xs"
            placeholder="Buscar por nome"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={filter === item.id ? "default" : "outline"}
              className="min-h-11 font-extrabold"
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:hidden">
          {members.map((member) => (
            <Card
              key={member.userId}
              className="cursor-pointer border-2 border-baba-blue/10"
              onClick={() =>
                router.push(`/financeiro/associados/${member.userId}`)
              }
            >
              <CardContent className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-extrabold text-baba-ink">{member.name}</p>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {ROLE_LABEL[member.role] ?? member.role}
                  </p>
                  <p className="mt-2 text-sm font-semibold">
                    {member.status === FeeStatus.PAID
                      ? formatBRL(member.amountCents)
                      : member.amountCents != null
                        ? `Previsto ${formatBRL(member.amountCents)}`
                        : "Sem valor"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge className={feeStatusClass(member.status)}>
                    {FEE_STATUS_LABEL[member.status]}
                  </Badge>
                  {member.status !== FeeStatus.PAID && (
                    <Button
                      type="button"
                      className="min-h-11 font-extrabold"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelected(member);
                      }}
                    >
                      Receber
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-4 hidden overflow-x-auto rounded-xl bg-card ring-1 ring-baba-blue/15 lg:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary text-xs font-extrabold uppercase tracking-wide text-baba-blue">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Papel</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Valor</th>
                <th className="px-4 py-3">Pagamento</th>
                <th className="px-4 py-3">Ação</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr
                  key={member.userId}
                  className="border-t border-baba-blue/10 font-semibold"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/financeiro/associados/${member.userId}`}
                      className="font-extrabold text-baba-blue underline-offset-2 hover:underline"
                    >
                      {member.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {ROLE_LABEL[member.role] ?? member.role}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={feeStatusClass(member.status)}>
                      {FEE_STATUS_LABEL[member.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{formatBRL(member.amountCents)}</td>
                  <td className="px-4 py-3">
                    {member.paidAt
                      ? new Date(member.paidAt).toLocaleDateString("pt-BR")
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      className="min-h-11 font-extrabold"
                      onClick={() => setSelected(member)}
                    >
                      {member.status === FeeStatus.PAID ? "Editar" : "Receber"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {members.length === 0 && !membersQuery.isLoading && (
          <div className="mt-4">
            <EmptyState
              title="Nenhum associado neste filtro"
              description="Ajuste a busca, o mês ou o status."
            />
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
          Fora da cobrança
        </h2>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          Banidos, cancelados e matrículas congeladas deste mês ficam fora dos
          totais de pendência.
          {summary?.outsideBillingCount
            ? ` ${summary.outsideBillingCount} pessoa(s).`
            : ""}
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:hidden">
          {outsideMembers.map((member) => (
            <Card
              key={member.userId}
              className="cursor-pointer border-2 border-baba-blue/10"
              onClick={() =>
                router.push(`/financeiro/associados/${member.userId}`)
              }
            >
              <CardContent className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-extrabold text-baba-ink">{member.name}</p>
                    <p className="text-xs font-semibold text-muted-foreground">
                      {ROLE_LABEL[member.role] ?? member.role}
                    </p>
                  </div>
                  <Badge
                    className={accountStatusClass(
                      member.accountStatus ?? "ACTIVE",
                    )}
                  >
                    {ACCOUNT_STATUS_LABEL[member.accountStatus] ??
                      member.accountStatus}
                  </Badge>
                </div>
                <p className="text-sm font-medium">
                  {member.accountStatusReason ?? "Sem justificativa"}
                </p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {member.accountStatusChangedAt
                    ? new Date(member.accountStatusChangedAt).toLocaleString(
                        "pt-BR",
                      )
                    : "Sem data"}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-4 hidden overflow-x-auto rounded-xl bg-card ring-1 ring-baba-blue/15 lg:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary text-xs font-extrabold uppercase tracking-wide text-baba-blue">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Papel</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Justificativa</th>
                <th className="px-4 py-3">Data</th>
              </tr>
            </thead>
            <tbody>
              {outsideMembers.map((member) => (
                <tr
                  key={member.userId}
                  className="border-t border-baba-blue/10 font-semibold"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/financeiro/associados/${member.userId}`}
                      className="font-extrabold text-baba-blue underline-offset-2 hover:underline"
                    >
                      {member.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {ROLE_LABEL[member.role] ?? member.role}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      className={accountStatusClass(
                        member.accountStatus ?? "ACTIVE",
                      )}
                    >
                      {ACCOUNT_STATUS_LABEL[member.accountStatus] ??
                        member.accountStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {member.accountStatusReason ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    {member.accountStatusChangedAt
                      ? new Date(member.accountStatusChangedAt).toLocaleString(
                          "pt-BR",
                        )
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {outsideMembers.length === 0 && !outsideQuery.isLoading && (
          <div className="mt-4">
            <EmptyState
              title="Ninguém fora da cobrança neste mês"
              description="Banidos, cancelados e matrículas congeladas aparecem aqui."
            />
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
          Convidados do mês
        </h2>
        <p className="mt-1 text-xs font-medium text-muted-foreground">
          O pagamento é lançado na presença da partida. Aqui entra o fechamento
          do mês.
        </p>
        <ul className="mt-3 space-y-2">
          {guests.map((guest) => (
            <li
              key={guest.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card px-3 py-3 ring-1 ring-baba-blue/15"
            >
              <div>
                <p className="font-extrabold">{guest.guestName}</p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {guest.matchTitle || "Baba"} ·{" "}
                  {new Date(guest.matchStartsAt).toLocaleDateString("pt-BR")}
                  {guest.broughtByName ? ` · levado por ${guest.broughtByName}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">
                  {guest.status === "EXEMPT"
                    ? "Isento"
                    : formatBRL(guest.amountCents)}
                </span>
                <Badge className={feeStatusClass(guest.status)}>
                  {GUEST_FEE_STATUS_LABEL[guest.status]}
                </Badge>
                <Link
                  href={`/partidas/${guest.matchId}`}
                  className="text-xs font-extrabold text-baba-blue underline"
                >
                  Presença
                </Link>
              </div>
            </li>
          ))}
          {guests.length === 0 && !guestsQuery.isLoading && (
            <li>
              <EmptyState
                title="Nenhum convidado neste mês"
                description="Quando houver convidados nas partidas, as taxas aparecem aqui."
              />
            </li>
          )}
        </ul>
      </section>

      <FeePaymentSheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected ? `Lançar ${selected.name}` : "Lançar mensalidade"}
        description={competenceLabel(year, month)}
        defaultAmountCents={settings?.memberFeeCents ?? null}
        initialStatus={selected?.status ?? "PAID"}
        initialAmountCents={selected?.amountCents}
        initialPaidAt={selected?.paidAt}
        initialNotes={selected?.notes}
        pending={payMutation.isPending}
        onSubmit={(values) => {
          if (!selected) return;
          payMutation.mutate({ userId: selected.userId, ...values });
        }}
      />
    </AppShell>
  );
}

function SummaryCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="border-2 border-baba-blue/10">
      <CardContent>
        <p className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
          {label}
        </p>
        <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-ink">
          {value}
        </p>
        {hint && (
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            {hint}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
