"use client";

import { FeeStatus } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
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
  apiFinanceMe,
  apiListOverdue,
  apiListUsers,
  apiUpsertFee,
} from "@/lib/api";

export default function FinanceiroPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const queryClient = useQueryClient();
  const isDiretoria = user?.role === "DIRETORIA";
  const now = useMemo(() => new Date(), []);
  const [year] = useState(now.getFullYear());
  const [month] = useState(now.getMonth() + 1);
  const [selectedUserId, setSelectedUserId] = useState("");

  const mineQuery = useQuery({
    queryKey: ["finance-me"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiFinanceMe(accessToken!),
  });

  const overdueQuery = useQuery({
    queryKey: ["finance-overdue", year, month],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiListOverdue(accessToken!, year, month),
  });

  const usersQuery = useQuery({
    queryKey: ["users"],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiListUsers(accessToken!),
  });

  const markPaidMutation = useMutation({
    mutationFn: (userId: string) =>
      apiUpsertFee(accessToken!, {
        userId,
        year,
        month,
        status: FeeStatus.PAID,
      }),
    onSuccess: () => {
      toast.success("Mensalidade marcada como paga");
      void queryClient.invalidateQueries({ queryKey: ["finance-overdue"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-me"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao atualizar",
      );
    },
  });

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const eligibility = mineQuery.data?.eligibility;

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Financeiro
      </h1>
      <p className="mt-1 text-sm font-medium">
        Competência {String(month).padStart(2, "0")}/{year}
      </p>

      <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
          Seu status
        </h2>
        {mineQuery.isLoading && <p className="mt-2 text-sm">Carregando…</p>}
        {eligibility && (
          <div className="mt-3">
            <p
              className={`inline-block rounded-md px-3 py-2 text-sm font-extrabold ${
                eligibility.eligible
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-red-100 text-red-900"
              }`}
            >
              {eligibility.eligible ? "Elegível para jogar" : "Não elegível"}
            </p>
            <p className="mt-2 text-sm font-medium">{eligibility.reason}</p>
          </div>
        )}

        <ul className="mt-4 space-y-2">
          {(mineQuery.data?.fees ?? []).slice(0, 6).map((fee) => (
            <li
              key={fee.id}
              className="flex items-center justify-between rounded-md bg-[var(--baba-sand)] px-3 py-2 text-sm font-semibold"
            >
              <span>
                {String(fee.month).padStart(2, "0")}/{fee.year}
              </span>
              <span>{fee.status}</span>
            </li>
          ))}
          {(mineQuery.data?.fees?.length ?? 0) === 0 && (
            <li className="text-sm text-[var(--baba-ink)]/70">
              Nenhuma mensalidade registrada ainda.
            </li>
          )}
        </ul>
      </section>

      {isDiretoria && (
        <>
          <section className="mt-6 rounded-xl border-2 border-[var(--baba-yellow)] bg-white p-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
              Atenção — inadimplentes / pendentes
            </h2>
            <p className="mt-1 text-xs font-medium text-[var(--baba-ink)]/70">
              Associados e sócios-torcedores sem mensalidade paga nesta
              competência.
            </p>
            <ul className="mt-4 space-y-2">
              {(overdueQuery.data ?? []).map((fee) => (
                <li
                  key={fee.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold"
                >
                  <span>{fee.userName ?? fee.userId}</span>
                  <button
                    type="button"
                    className="rounded-md bg-[var(--baba-blue)] px-3 py-1.5 text-xs font-bold text-white"
                    onClick={() => markPaidMutation.mutate(fee.userId)}
                  >
                    Marcar pago
                  </button>
                </li>
              ))}
              {(overdueQuery.data?.length ?? 0) === 0 &&
                !overdueQuery.isLoading && (
                  <li className="text-sm font-medium text-emerald-800">
                    Ninguém pendente nesta competência.
                  </li>
                )}
            </ul>
          </section>

          <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
              Registrar pagamento
            </h2>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <Select
                items={(usersQuery.data ?? [])
                  .filter((u) =>
                    ["ASSOCIADO", "SOCIO_TORCEDOR"].includes(u.role),
                  )
                  .map((u) => ({ value: u.id, label: u.name }))}
                value={selectedUserId || null}
                onValueChange={(value) =>
                  setSelectedUserId(typeof value === "string" ? value : "")
                }
              >
                <SelectTrigger className="min-h-10 w-full flex-1 font-semibold">
                  <SelectValue placeholder="Selecione o associado" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {(usersQuery.data ?? [])
                    .filter((u) =>
                      ["ASSOCIADO", "SOCIO_TORCEDOR"].includes(u.role),
                    )
                    .map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <button
                type="button"
                disabled={!selectedUserId || markPaidMutation.isPending}
                className="rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
                onClick={() => markPaidMutation.mutate(selectedUserId)}
              >
                Marcar pago
              </button>
            </div>
          </section>
        </>
      )}
    </AppShell>
  );
}
