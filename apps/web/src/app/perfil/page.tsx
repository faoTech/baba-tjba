"use client";

import {
  HeartTeam,
  PlayerPosition,
  updateOwnNameSchema,
  updatePlayerProfileSchema,
  UserRole,
} from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import {
  BirthdayField,
  birthdayPayload,
  EMPTY_BIRTHDAY,
  toBirthdayDraft,
  type BirthdayDraft,
} from "@/components/birthday-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiGetMyProfile,
  apiUpdateMyProfile,
  apiUpdateOwnName,
} from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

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

const HEART_TEAM_LABEL: Record<string, string> = {
  BAHIA: "Bahia",
  VITORIA: "Vitória",
};

function parseOptionalShirt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d{1,2}$/.test(trimmed)) {
    throw new Error("Número da camisa deve ser entre 1 e 99");
  }
  return Number(trimmed);
}

export default function PerfilPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [birthday, setBirthday] = useState<BirthdayDraft>(EMPTY_BIRTHDAY);
  const [shirtNumber, setShirtNumber] = useState("");
  const [baviShirtNumber, setBaviShirtNumber] = useState("");
  const [positions, setPositions] = useState<string[]>([]);
  const [heartTeam, setHeartTeam] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ["my-profile"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiGetMyProfile(accessToken!),
  });

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  useEffect(() => {
    if (profileQuery.data) {
      setNickname(profileQuery.data.nickname ?? "");
      setBirthday(toBirthdayDraft(profileQuery.data.birthday));
      setShirtNumber(
        profileQuery.data.shirtNumber != null
          ? String(profileQuery.data.shirtNumber)
          : "",
      );
      setBaviShirtNumber(
        profileQuery.data.baviShirtNumber != null
          ? String(profileQuery.data.baviShirtNumber)
          : "",
      );
      setPositions(profileQuery.data.positions);
      setHeartTeam(profileQuery.data.heartTeam);
    }
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsedName = updateOwnNameSchema.safeParse({ name });
      if (!parsedName.success) {
        throw new Error(
          parsedName.error.issues[0]?.message ?? "Nome inválido",
        );
      }
      const parsed = updatePlayerProfileSchema.safeParse({
        nickname: nickname.trim() ? nickname.trim() : null,
        birthday: birthdayPayload(birthday),
        shirtNumber: parseOptionalShirt(shirtNumber),
        baviShirtNumber: parseOptionalShirt(baviShirtNumber),
        positions:
          user?.role === UserRole.SOCIO_TORCEDOR
            ? []
            : user?.role === UserRole.GOLEIRO
              ? [PlayerPosition.GK]
              : positions,
        heartTeam,
      });
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues[0]?.message ?? "Dados do perfil inválidos",
        );
      }
      const updatedUser = await apiUpdateOwnName(
        accessToken!,
        parsedName.data.name,
      );
      const profile = await apiUpdateMyProfile(accessToken!, parsed.data);
      return { updatedUser, profile };
    },
    onSuccess: ({ updatedUser }) => {
      setUser(updatedUser);
      toast.success("Perfil atualizado");
      void queryClient.invalidateQueries({ queryKey: ["my-profile"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao salvar perfil",
      );
    },
  });

  function togglePosition(pos: string) {
    if (user?.role === UserRole.GOLEIRO) return;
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

  const baviTeamLabel = heartTeam
    ? (HEART_TEAM_LABEL[heartTeam] ?? "BaVi")
    : "BaVi";

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Meu perfil
      </h1>
      <p className="mt-1 text-sm font-medium text-[var(--baba-ink)]/80">
        Nome, apelido, aniversário, camisa do Baba e camisa do BaVi.
      </p>

      <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
          Identificação
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="perfil-nome" className="font-bold text-[var(--baba-ink)]">
              Nome
            </Label>
            <Input
              id="perfil-nome"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="perfil-apelido" className="font-bold text-[var(--baba-ink)]">
              Apelido
            </Label>
            <Input
              id="perfil-apelido"
              value={nickname}
              maxLength={40}
              placeholder="Como te chamam no Baba"
              onChange={(event) => setNickname(event.target.value)}
            />
          </div>
          <BirthdayField
            id="perfil-aniversario"
            value={birthday}
            onChange={setBirthday}
            className="gap-1.5"
            labelClassName="font-bold text-[var(--baba-ink)]"
          />
          <div className="grid gap-1.5">
            <Label
              htmlFor="perfil-camisa-baba"
              className="font-bold text-[var(--baba-ink)]"
            >
              Número da camisa do Baba
            </Label>
            <Input
              id="perfil-camisa-baba"
              inputMode="numeric"
              value={shirtNumber}
              placeholder="1 a 99"
              onChange={(event) => setShirtNumber(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label
              htmlFor="perfil-camisa-bavi"
              className="font-bold text-[var(--baba-ink)]"
            >
              Número da camisa do BaVi ({baviTeamLabel})
            </Label>
            <Input
              id="perfil-camisa-bavi"
              inputMode="numeric"
              value={baviShirtNumber}
              placeholder={
                heartTeam
                  ? `Número do ${baviTeamLabel}`
                  : "Escolha o time do coração abaixo"
              }
              onChange={(event) => setBaviShirtNumber(event.target.value)}
            />
          </div>
        </div>
      </section>

      {user?.role !== UserRole.SOCIO_TORCEDOR && (
        <section className="mt-4 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-[var(--baba-blue)]">
            Posições
          </h2>
          <div className="flex flex-wrap gap-2">
            {(user?.role === UserRole.GOLEIRO
              ? [PlayerPosition.GK]
              : Object.values(PlayerPosition)
            ).map((pos) => {
              const selected =
                user?.role === UserRole.GOLEIRO
                  ? pos === PlayerPosition.GK
                  : positions.includes(pos);
              return (
                <button
                  key={pos}
                  type="button"
                  disabled={user?.role === UserRole.GOLEIRO}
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
      )}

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
