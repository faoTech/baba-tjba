"use client";

import {
  HeartTeam,
  PlayerPosition,
  updatePlayerProfileSchema,
} from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { ApiError, apiGetMyProfile, apiUpdateMyProfile } from "@/lib/api";

const POSITION_LABELS: Record<string, string> = {
  GK: "Goleiro",
  CB: "Zagueiro",
  LB: "Lateral esq.",
  RB: "Lateral dir.",
  CDM: "Volante",
  CM: "Meia",
  CAM: "Meia atacante",
  LW: "Ponta esq.",
  RW: "Ponta dir.",
  ST: "Atacante",
};

export default function PerfilPage() {
  const { ready, accessToken } = useRequireAuth();
  const queryClient = useQueryClient();
  const [positions, setPositions] = useState<string[]>([]);
  const [heartTeam, setHeartTeam] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ["my-profile"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiGetMyProfile(accessToken!),
  });

  useEffect(() => {
    if (profileQuery.data) {
      setPositions(profileQuery.data.positions);
      setHeartTeam(profileQuery.data.heartTeam);
    }
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const parsed = updatePlayerProfileSchema.parse({
        positions,
        heartTeam,
      });
      return apiUpdateMyProfile(accessToken!, parsed);
    },
    onSuccess: () => {
      toast.success("Perfil atualizado");
      void queryClient.invalidateQueries({ queryKey: ["my-profile"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao salvar perfil",
      );
    },
  });

  function togglePosition(pos: string) {
    setPositions((prev) => {
      if (prev.includes(pos)) return prev.filter((p) => p !== pos);
      if (prev.length >= 3) {
        toast.error("No máximo 3 posições");
        return prev;
      }
      return [...prev, pos];
    });
  }

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Meu perfil
      </h1>
      <p className="mt-1 text-sm font-medium text-[var(--baba-ink)]/80">
        Até 3 posições e time do coração (BaVi).
      </p>

      <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
          Posições
        </h2>
        <div className="flex flex-wrap gap-2">
          {Object.values(PlayerPosition).map((pos) => {
            const selected = positions.includes(pos);
            return (
              <button
                key={pos}
                type="button"
                onClick={() => togglePosition(pos)}
                className={`rounded-md px-3 py-2 text-sm font-bold ${
                  selected
                    ? "bg-[var(--baba-blue)] text-white"
                    : "bg-[var(--baba-sand)] text-[var(--baba-ink)] ring-1 ring-[var(--baba-blue)]/30"
                }`}
              >
                {POSITION_LABELS[pos] ?? pos}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-4 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
          Time do coração
        </h2>
        <div className="flex flex-wrap gap-2">
          {[
            { value: HeartTeam.BAHIA, label: "Bahia" },
            { value: HeartTeam.VITORIA, label: "Vitória" },
            { value: null, label: "Não informar" },
          ].map((opt) => {
            const selected = heartTeam === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setHeartTeam(opt.value)}
                className={`rounded-md px-3 py-2 text-sm font-bold ${
                  selected
                    ? "bg-[var(--baba-yellow)] text-[var(--baba-blue-deep)]"
                    : "bg-[var(--baba-sand)] ring-1 ring-[var(--baba-blue)]/30"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      <button
        type="button"
        disabled={saveMutation.isPending || profileQuery.isLoading}
        onClick={() => saveMutation.mutate()}
        className="mt-6 w-full rounded-md bg-[var(--baba-blue)] px-4 py-3 text-base font-extrabold text-white disabled:opacity-60 sm:w-auto"
      >
        {saveMutation.isPending ? "Salvando…" : "Salvar perfil"}
      </button>
    </AppShell>
  );
}
