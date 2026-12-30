"use client";

import { FeeStatus, UserRole } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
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
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiFinanceMemberDetail,
  apiFinanceSettings,
  apiUpsertFee,
  type PublicFee,
} from "@/lib/api";
import {
  ACCOUNT_STATUS_LABEL,
  FEE_STATUS_LABEL,
  ROLE_LABEL,
  accountStatusClass,
  feeStatusClass,
} from "@/lib/finance-labels";
import { MONTH_LABELS, formatBRL } from "@/lib/money";

export default function FinanceiroAssociadoPage() {
  const params = useParams<{ userId: string }>();
  const router = useRouter();
  const userId = params.userId;
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === UserRole.DIRETORIA;
  const queryClient = useQueryClient();
  const now = useMemo(() => new Date(), []);
  const [year, setYear] = useState(now.getFullYear());
  const [selected, setSelected] = useState<PublicFee | null>(null);

  useEffect(() => {
    if (ready && user && !isDiretoria) {
      router.replace("/financeiro");
    }
  }, [ready, user, isDiretoria, router]);

  const settingsQuery = useQuery({
    queryKey: ["finance-settings"],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiFinanceSettings(accessToken!),
  });

  const detailQuery = useQuery({
    queryKey: ["finance-member", userId, year],
    enabled: ready && isDiretoria && Boolean(accessToken && userId),
    queryFn: () => apiFinanceMemberDetail(accessToken!, userId, year),
  });

  const payMutation = useMutation({
    mutationFn: (values: {
      month: number;
      status: "PAID" | "PENDING" | "OVERDUE";
      amountCents?: number;
      paidAt?: string;
      notes?: string;
    }) =>
      apiUpsertFee(accessToken!, {
        userId,
        year,
        month: values.month,
        status: values.status,
        amountCents: values.amountCents,
        paidAt: values.paidAt,
        notes: values.notes,
      }),
    onSuccess: () => {
      toast.success("Mensalidade atualizada");
      setSelected(null);
      void queryClient.invalidateQueries({ queryKey: ["finance-member"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-members"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-summary"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao atualizar",
      );
    },
  });

  if (!ready || !isDiretoria) {
    return <LoadingScreen variant="plain" />;
  }

  const detail = detailQuery.data;
  const months = detail?.months ?? [];

  return (
    <AppShell wide>
      <Link
        href="/financeiro"
        className="inline-flex items-center gap-1 text-sm font-bold text-baba-blue underline-offset-2 hover:underline"
      >
        <ChevronLeft className="size-4" />
        Financeiro
      </Link>

      <PageHeader
        className="mt-3"
        title={detail?.name ?? "Associado"}
        description={
          detail
            ? `${ROLE_LABEL[detail.role] ?? detail.role} · ficha financeira`
            : "Carregando ficha…"
        }
      />

      {detail && (
        <Card className="mt-4 border-2 border-baba-blue/15">
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge
                className={
                  detail.eligibility.eligible
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-red-100 text-red-900"
                }
              >
                {detail.eligibility.eligible
                  ? "Elegível para jogar"
                  : "Não elegível"}
              </Badge>
              <p className="mt-2 text-sm font-medium">
                {detail.eligibility.reason}
              </p>
              {(detail.accountStatus ?? "ACTIVE") !== "ACTIVE" && (
                <div className="mt-3">
                  <Badge
                    className={accountStatusClass(
                      detail.accountStatus ?? "ACTIVE",
                    )}
                  >
                    {ACCOUNT_STATUS_LABEL[detail.accountStatus] ??
                      detail.accountStatus}
                  </Badge>
                  {detail.accountStatusReason && (
                    <p className="mt-2 text-sm font-medium">
                      {detail.accountStatusReason}
                    </p>
                  )}
                </div>
              )}
            </div>
            <p className="text-sm font-semibold text-muted-foreground">
              {detail.phone}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="mt-6 flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="min-h-11 min-w-11"
          onClick={() => setYear((current) => current - 1)}
          aria-label="Ano anterior"
        >
          <ChevronLeft />
        </Button>
        <p className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
          {year}
        </p>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          className="min-h-11 min-w-11"
          onClick={() => setYear((current) => current + 1)}
          aria-label="Próximo ano"
        >
          <ChevronRight />
        </Button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {months.map((fee) => (
          <Card key={`${fee.year}-${fee.month}`} className="border-2 border-baba-blue/10">
            <CardHeader className="flex-row items-start justify-between gap-2">
              <CardTitle className="font-[family-name:var(--font-display)] text-xl font-extrabold text-baba-blue">
                {MONTH_LABELS[fee.month - 1]}
              </CardTitle>
              <Badge
                className={
                  fee.billingPaused
                    ? "bg-slate-200 text-slate-900"
                    : feeStatusClass(fee.status)
                }
              >
                {fee.billingPaused
                  ? "Fora da cobrança"
                  : FEE_STATUS_LABEL[fee.status]}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm font-semibold">
                {fee.billingPaused && fee.status !== FeeStatus.PAID
                  ? "Mensalidade pausada neste mês"
                  : fee.status === FeeStatus.PAID
                    ? formatBRL(fee.amountCents)
                    : fee.amountCents != null
                      ? `Previsto ${formatBRL(fee.amountCents)}`
                      : "Sem valor"}
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                {fee.paidAt
                  ? `Pago em ${new Date(fee.paidAt).toLocaleDateString("pt-BR")}`
                  : "Sem data de pagamento"}
              </p>
              {fee.notes && (
                <p className="text-xs font-medium text-muted-foreground">
                  {fee.notes}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {!(fee.billingPaused && fee.status !== FeeStatus.PAID) && (
                  <Button
                    type="button"
                    className="min-h-11 cursor-pointer font-extrabold"
                    onClick={() => setSelected(fee)}
                  >
                    {fee.status === FeeStatus.PAID ? "Editar" : "Receber"}
                  </Button>
                )}
                {fee.status === FeeStatus.PAID && !fee.billingPaused && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 cursor-pointer font-extrabold"
                    disabled={payMutation.isPending}
                    onClick={() =>
                      payMutation.mutate({
                        month: fee.month,
                        status: "PENDING",
                        amountCents: fee.amountCents ?? undefined,
                        notes: fee.notes ?? undefined,
                      })
                    }
                  >
                    Desfazer
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <FeePaymentSheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={
          selected
            ? `${MONTH_LABELS[selected.month - 1]} ${selected.year}`
            : "Lançar mensalidade"
        }
        description={detail?.name}
        defaultAmountCents={settingsQuery.data?.memberFeeCents ?? null}
        initialStatus={selected?.status ?? "PAID"}
        initialAmountCents={selected?.amountCents}
        initialPaidAt={selected?.paidAt}
        initialNotes={selected?.notes}
        pending={payMutation.isPending}
        onSubmit={(values) => {
          if (!selected) return;
          payMutation.mutate({ month: selected.month, ...values });
        }}
      />
    </AppShell>
  );
}
