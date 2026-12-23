"use client";

import { formatBrPhoneMask, loginSchema } from "@baba-tjba/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import type { z } from "zod";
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
import { ApiError, apiLogin } from "@/lib/api";
import { firstAccessPath, needsFirstAccess } from "@/lib/onboarding";
import { useAuthStore } from "@/stores/auth-store";

type LoginForm = z.input<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
  });

  const phoneField = register("phone");

  const onSubmit = handleSubmit(async (values) => {
    try {
      const parsed = loginSchema.parse(values);
      const session = await apiLogin(parsed.phone, parsed.password);
      setSession(session);
      toast.success(`Bem-vindo, ${session.user.name}!`);
      router.push(
        needsFirstAccess(session.user) ? firstAccessPath() : "/",
      );
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Não foi possível entrar. Tente novamente.";
      toast.error(message);
    }
  });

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
            Entrar
          </CardTitle>
          <CardDescription className="font-semibold text-baba-yellow">
            Telefone + PIN
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="phone" className="font-semibold text-white">
                Telefone (com DDD)
              </Label>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="(71) 99999-9999"
                maxLength={16}
                className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                {...phoneField}
                onChange={(event) => {
                  event.target.value = formatBrPhoneMask(event.target.value);
                  return phoneField.onChange(event);
                }}
              />
              {errors.phone && (
                <span className="text-xs font-bold text-baba-yellow">
                  {errors.phone.message}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password" className="font-semibold text-white">
                PIN / senha
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••"
                className="min-h-11 border-white/40 bg-white text-base font-bold text-baba-ink"
                {...register("password")}
              />
              {errors.password && (
                <span className="text-xs font-bold text-baba-yellow">
                  {errors.password.message}
                </span>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              variant="secondary"
              className="mt-2 min-h-11 bg-baba-yellow text-base font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
            >
              {isSubmitting ? "Entrando…" : "Entrar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}