"use client";

import {
  changePasswordSchema,
  completeOnboardingSchema,
  formatBrPhoneMask,
  HeartTeam,
  PlayerPosition,
  UserRole,
} from "@baba-tjba/shared";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  BirthdayField,
  birthdayPayload,
  EMPTY_BIRTHDAY,
  toBirthdayDraft,
  type BirthdayDraft,
} from "@/components/birthday-field";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ApiError,
  apiChangePassword,
  apiCompleteOnboarding,
  apiGetInvite,
  apiGetMyProfile,
  apiLogin,
  apiMe,
  type PublicInvite,
} from "@/lib/api";
import { ROLE_LABEL } from "@/lib/finance-labels";
import { needsFirstAccess } from "@/lib/onboarding";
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

type Step = "loading" | "error" | "pin" | "password" | "profile" | "done";

export function FirstAccessFlow({ token }: { token?: string }) {
  const router = useRouter();
  const { accessToken, user, setSession, setUser, clearSession } =
    useAuthStore();
  const [hydrated, setHydrated] = useState(false);
  const [invite, setInvite] = useState<PublicInvite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  // null até o perfil carregar, para não apagar o aniversário informado pela diretoria.
  const [birthday, setBirthday] = useState<BirthdayDraft | null>(null);
  const [positions, setPositions] = useState<string[]>([]);
  const [heartTeam, setHeartTeam] = useState<HeartTeam | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    async function load() {
      try {
        let currentUser = user;
        if (accessToken) {
          try {
            currentUser = await apiMe(accessToken);
            if (cancelled) return;
            setUser(currentUser);
          } catch {
            if (cancelled) return;
            clearSession();
            currentUser = null;
          }
        }

        if (token) {
          const data = await apiGetInvite(token);
          if (cancelled) return;
          setInvite(data);
          setName(currentUser?.name ?? data.name);
          if (data.role === UserRole.GOLEIRO) {
            setPositions([PlayerPosition.GK]);
          }
          if (currentUser && currentUser.phone !== data.phone) {
            clearSession();
          }
          return;
        }

        if (currentUser && accessToken) {
          setName(currentUser.name);
          if (!needsFirstAccess(currentUser)) {
            router.replace("/");
            return;
          }
          const profile = await apiGetMyProfile(accessToken);
          if (cancelled) return;
          if (profile.nickname) setNickname(profile.nickname);
      setBirthday((prev) => prev ?? toBirthdayDraft(profile.birthday));
          setBirthday((prev) => prev ?? toBirthdayDraft(profile.birthday));
          if (profile.heartTeam) setHeartTeam(profile.heartTeam as HeartTeam);
          if (currentUser.role === UserRole.GOLEIRO) {
            setPositions(
              profile.positions.includes(PlayerPosition.GK)
                ? profile.positions
                : [PlayerPosition.GK, ...profile.positions].slice(0, 3),
            );
          } else {
            setPositions(profile.positions);
          }
          return;
        }

        setError(
          "Abra o link de convite enviado pela diretoria para fazer o primeiro acesso.",
        );
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Não foi possível abrir este convite.",
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
    // user is read once on load; session updates happen after login/password.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, token, accessToken, clearSession, setUser, router]);

  useEffect(() => {
    if (!accessToken || !user || user.mustChangePassword) return;
    if (user.onboardingCompleted) return;
    void apiGetMyProfile(accessToken).then((profile) => {
      if (profile.nickname) setNickname(profile.nickname);
      if (profile.heartTeam) setHeartTeam(profile.heartTeam as HeartTeam);
      if (user.role === UserRole.GOLEIRO) {
        setPositions(
          profile.positions.includes(PlayerPosition.GK)
            ? profile.positions
            : [PlayerPosition.GK, ...profile.positions].slice(0, 3),
        );
      } else if (profile.positions.length > 0) {
        setPositions(profile.positions);
      }
    });
  }, [accessToken, user]);

  const role = invite?.role ?? user?.role ?? "";
  const phone = invite?.phone ?? user?.phone ?? "";
  const showPositions = role !== UserRole.SOCIO_TORCEDOR;

  const step: Step = useMemo(() => {
    if (!hydrated) return "loading";
    if (error) return "error";
    if (token && !invite) return "loading";
    if (!accessToken || !user) return token ? "pin" : "error";
    if (invite && user.phone !== invite.phone) return "pin";
    if (user.mustChangePassword) return "password";
    if (!user.onboardingCompleted) return "profile";
    return "done";
  }, [hydrated, error, token, invite, accessToken, user]);

  useEffect(() => {
    if (step === "done") {
      router.replace("/");
    }
  }, [step, router]);

  function togglePosition(pos: string) {
    if (role === UserRole.GOLEIRO && pos === PlayerPosition.GK) {
      return;
    }
    setPositions((prev) => {
      if (prev.includes(pos)) return prev.filter((item) => item !== pos);
      if (prev.length >= 3) {
        toast.error("No máximo 3 posições");
        return prev;
      }
      return [...prev, pos];
    });
  }

  async function handleLogin() {
    if (!invite) return;
    setSubmitting(true);
    try {
      const session = await apiLogin(invite.phone, pin);
      setSession(session);
      toast.success("PIN confirmado. Defina sua senha.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "PIN inválido. Tente de novo.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePassword() {
    if (!accessToken) return;
    const parsed = changePasswordSchema.safeParse({
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Senha inválida");
      return;
    }
    setSubmitting(true);
    try {
      const updated = await apiChangePassword(accessToken, parsed.data);
      setUser(updated);
      toast.success("Senha definida. Complete seu perfil.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Não foi possível salvar a senha",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleProfile() {
    if (!accessToken || !user) return;
    const payloadPositions =
      user.role === UserRole.SOCIO_TORCEDOR
        ? []
        : user.role === UserRole.GOLEIRO && !positions.includes(PlayerPosition.GK)
          ? [PlayerPosition.GK, ...positions].slice(0, 3)
          : positions;
    const parsed = completeOnboardingSchema.safeParse({
      name,
      nickname,
      birthday: birthday ? birthdayPayload(birthday) : undefined,
      positions: payloadPositions,
      heartTeam,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }
    if (
      (user.role === UserRole.ASSOCIADO || user.role === UserRole.DIRETORIA) &&
      parsed.data.positions.length < 1
    ) {
      toast.error("Escolha pelo menos 1 posição");
      return;
    }
    setSubmitting(true);
    try {
      const updated = await apiCompleteOnboarding(accessToken, parsed.data);
      setUser(updated);
      toast.success("Primeiro acesso concluído");
      router.replace("/");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Não foi possível concluir o perfil",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="header-surface flex min-h-dvh items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md border-2 border-white/30 bg-baba-blue-deep/95 text-white shadow-xl backdrop-blur-sm">
        <CardHeader className="items-center text-center">
          <Image
            src="/logo-baba-tjba.png"
            alt="Logo Baba TJBA"
            width={120}
            height={140}
            className="mb-2 h-auto w-24"
            priority
          />
          <CardTitle className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-white">
            Primeiro acesso
          </CardTitle>
          <CardDescription className="font-semibold text-baba-yellow">
            {invite
              ? `${invite.name} · ${ROLE_LABEL[invite.role] ?? invite.role}`
              : "Entre com o PIN e complete seu perfil"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === "loading" && (
            <p className="text-center text-sm font-semibold">Carregando convite…</p>
          )}

          {step === "error" && (
            <div className="space-y-4 text-center">
              <p className="text-sm font-semibold text-baba-yellow">
                {error ??
                  "Abra o link de convite enviado pela diretoria para fazer o primeiro acesso."}
              </p>
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-baba-yellow px-4 text-sm font-extrabold text-baba-blue-deep"
              >
                Ir para o login
              </Link>
            </div>
          )}

          {step === "pin" && invite && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handleLogin();
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="convite-telefone" className="font-semibold text-white">
                  Telefone
                </Label>
                <Input
                  id="convite-telefone"
                  value={formatBrPhoneMask(phone)}
                  readOnly
                  className="min-h-11 border-white/40 bg-white/80 text-base font-bold text-baba-ink"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="convite-pin" className="font-semibold text-white">
                  PIN temporário ou senha
                </Label>
                <Input
                  id="convite-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={pin}
                  maxLength={6}
                  placeholder="6 dígitos"
                  className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                  onChange={(event) => setPin(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                variant="secondary"
                className="mt-2 min-h-11 bg-baba-yellow text-base font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
              >
                {submitting ? "Entrando…" : "Entrar"}
              </Button>
            </form>
          )}

          {step === "password" && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handlePassword();
              }}
            >
              <p className="text-sm font-semibold text-white/90">
                Defina uma senha nova. O PIN temporário deixa de valer.
              </p>
              <div className="flex flex-col gap-2">
                <Label htmlFor="nova-senha" className="font-semibold text-white">
                  Nova senha
                </Label>
                <Input
                  id="nova-senha"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="confirma-senha" className="font-semibold text-white">
                  Confirmar senha
                </Label>
                <Input
                  id="confirma-senha"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                variant="secondary"
                className="mt-2 min-h-11 bg-baba-yellow text-base font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
              >
                {submitting ? "Salvando…" : "Salvar senha"}
              </Button>
            </form>
          )}

          {step === "profile" && user && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handleProfile();
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="perfil-nome" className="font-semibold text-white">
                  Nome
                </Label>
                <Input
                  id="perfil-nome"
                  value={name}
                  className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="perfil-apelido" className="font-semibold text-white">
                  Apelido
                </Label>
                <Input
                  id="perfil-apelido"
                  value={nickname}
                  maxLength={40}
                  placeholder="Como te chamam no Baba"
                  className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                  onChange={(event) => setNickname(event.target.value)}
                />
              </div>

              <BirthdayField
                id="perfil-aniversario"
                value={birthday ?? EMPTY_BIRTHDAY}
                onChange={setBirthday}
                labelClassName="font-semibold text-white"
                triggerClassName="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
              />

              {showPositions && (
                <div className="flex flex-col gap-2">
                  <Label className="font-semibold text-white">
                    Posições {role === UserRole.GOLEIRO ? "(goleiro já marcado)" : ""}
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(PlayerPosition).map((pos) => {
                      const selected = positions.includes(pos);
                      const locked =
                        role === UserRole.GOLEIRO && pos === PlayerPosition.GK;
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => togglePosition(pos)}
                          className={`rounded-md px-3 py-2 text-sm font-bold ${
                            selected
                              ? "bg-baba-yellow text-baba-blue-deep"
                              : "bg-white/15 text-white ring-1 ring-white/30"
                          } ${locked ? "cursor-default" : ""}`}
                        >
                          {POSITION_LABELS[pos] ?? pos}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Label className="font-semibold text-white">Time do coração</Label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: HeartTeam.BAHIA, label: "Bahia" },
                    { value: HeartTeam.VITORIA, label: "Vitória" },
                  ].map((opt) => {
                    const selected = heartTeam === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setHeartTeam(opt.value)}
                        className={`rounded-md px-3 py-2 text-sm font-bold ${
                          selected
                            ? "bg-baba-yellow text-baba-blue-deep"
                            : "bg-white/15 text-white ring-1 ring-white/30"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                variant="secondary"
                className="mt-2 min-h-11 bg-baba-yellow text-base font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
              >
                {submitting ? "Salvando…" : "Concluir primeiro acesso"}
              </Button>
            </form>
          )}

          {step === "done" && (
            <p className="text-center text-sm font-semibold">Entrando no app…</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
