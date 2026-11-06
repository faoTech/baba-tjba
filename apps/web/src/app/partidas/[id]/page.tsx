"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiAddGuestAttendance,
  apiAddMemberAttendance,
  apiGetMatch,
  apiListAttendance,
  apiListUsers,
  apiOpenAttendance,
  apiRefreshAttendanceEligibility,
  apiRemoveAttendance,
} from "@/lib/api";

export default function PartidaDetailPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();

  const [memberId, setMemberId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [broughtById, setBroughtById] = useState("");

  const matchQuery = useQuery({
    queryKey: ["match", matchId],
    enabled: ready && Boolean(accessToken && matchId),
    queryFn: () => apiGetMatch(accessToken!, matchId),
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

  const presentUserIds = useMemo(
    () =>
      new Set(
        (attendanceQuery.data ?? [])
          .filter((a) => a.userId)
          .map((a) => a.userId as string),
      ),
    [attendanceQuery.data],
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

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const match = matchQuery.data;
  const attendance = attendanceQuery.data ?? [];

  return (
    <AppShell>
      <Link
        href="/partidas"
        className="text-sm font-bold text-[var(--baba-blue)] underline-offset-2 hover:underline"
      >
        ← Partidas
      </Link>

      {match && (
        <div className="mt-3">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
            {match.title || "Baba TJBA"}
          </h1>
          <p className="text-sm font-semibold">
            {new Date(match.startsAt).toLocaleString("pt-BR")} · {match.location}
          </p>
          <p className="mt-1 text-xs font-medium">
            Status <strong>{match.status}</strong> · {match.playersPerSide}x
            {match.playersPerSide} · {match.tactic}
          </p>
          {(match.blueCaptainName || match.yellowCaptainName) && (
            <p className="mt-1 text-xs font-medium text-[var(--baba-ink)]/70">
              Capitães: {match.blueCaptainName ?? "—"} ×{" "}
              {match.yellowCaptainName ?? "—"}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {isDiretoria && match?.status === "DRAFT" && (
          <button
            type="button"
            onClick={() => openMutation.mutate()}
            className="rounded-md bg-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-white"
          >
            Abrir presença
          </button>
        )}
        {isDiretoria && (
          <button
            type="button"
            onClick={() => refreshMutation.mutate()}
            className="rounded-md border-2 border-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue)]"
          >
            Recalcular elegibilidade
          </button>
        )}
        <Link
          href={`/partidas/${matchId}/escalacao`}
          className="rounded-md bg-[var(--baba-yellow)] px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)]"
        >
          Bate de times
        </Link>
        <Link
          href={`/partidas/${matchId}/jogo`}
          className="rounded-md bg-[var(--baba-blue)] px-3 py-2 text-xs font-extrabold text-white"
        >
          Placar / eventos
        </Link>
        <Link
          href={`/partidas/${matchId}/banner`}
          className="rounded-md border-2 border-[var(--baba-yellow)] bg-[var(--baba-yellow)]/20 px-3 py-2 text-xs font-extrabold text-[var(--baba-blue-deep)]"
        >
          Banner WhatsApp
        </Link>
      </div>

      {isDiretoria && (
        <section className="mt-6 space-y-4 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
            Adicionar à presença
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              className="flex-1 rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
            >
              <option value="">Associado / goleiro</option>
              {(usersQuery.data ?? [])
                .filter((u) => !presentUserIds.has(u.id))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={!memberId || addMemberMutation.isPending}
              onClick={() => addMemberMutation.mutate()}
              className="rounded-md bg-[var(--baba-blue)] px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
            >
              Adicionar
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <input
              placeholder="Nome do convidado"
              className="rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold sm:col-span-1"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
            <select
              className="rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold sm:col-span-1"
              value={broughtById}
              onChange={(e) => setBroughtById(e.target.value)}
            >
              <option value="">Levado por…</option>
              {(usersQuery.data ?? [])
                .filter((u) =>
                  ["ASSOCIADO", "DIRETORIA"].includes(u.role),
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={
                !guestName || !broughtById || addGuestMutation.isPending
              }
              onClick={() => addGuestMutation.mutate()}
              className="rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
            >
              Convidado
            </button>
          </div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
          Lista de presença ({attendance.length})
        </h2>
        <p className="mt-1 text-xs font-medium text-[var(--baba-ink)]/70">
          Ordem de chegada. Elegíveis têm preferência na escolha; convidados
          depois.
        </p>
        <ul className="mt-3 space-y-2">
          {attendance.map((row) => (
            <li
              key={row.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                row.eligible
                  ? "bg-white ring-1 ring-[var(--baba-blue)]/15"
                  : "bg-red-50 ring-1 ring-red-200"
              }`}
            >
              <div>
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--baba-blue)] text-xs font-extrabold text-white">
                  {row.arrivalOrder}
                </span>
                {row.kind === "GUEST" ? (
                  <>
                    {row.guestName}{" "}
                    <span className="text-xs font-bold text-[var(--baba-ink)]/60">
                      (convidado · {row.broughtByName})
                    </span>
                  </>
                ) : (
                  <>
                    {row.userName}{" "}
                    <span className="text-xs font-bold text-[var(--baba-ink)]/60">
                      ({row.userRole})
                    </span>
                  </>
                )}
                <p className="ml-8 text-xs font-medium text-[var(--baba-ink)]/70">
                  {row.eligible ? "Elegível" : "Não elegível"} —{" "}
                  {row.eligibilityReason}
                </p>
              </div>
              {isDiretoria && (
                <button
                  type="button"
                  onClick={() => removeMutation.mutate(row.id)}
                  className="text-xs font-bold text-red-700 underline"
                >
                  Remover
                </button>
              )}
            </li>
          ))}
          {attendance.length === 0 && (
            <li className="text-sm text-[var(--baba-ink)]/70">
              Ninguém na lista ainda.
            </li>
          )}
        </ul>
      </section>
    </AppShell>
  );
}
