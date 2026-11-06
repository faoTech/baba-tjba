"use client";

import { loginSchema } from "@baba-tjba/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import type { z } from "zod";
import { ApiError, apiLogin } from "@/lib/api";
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

  const onSubmit = handleSubmit(async (values) => {
    try {
      const parsed = loginSchema.parse(values);
      const session = await apiLogin(parsed.phone, parsed.password);
      setSession(session);
      toast.success(`Bem-vindo, ${session.user.name}!`);
      router.push("/");
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : "Não foi possível entrar. Tente novamente.";
      toast.error(message);
    }
  });

  return (
    <main className="jersey-stripes flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border-2 border-white/30 bg-[var(--baba-blue-deep)]/90 p-6 shadow-xl backdrop-blur sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src="/logo-baba-tjba.png"
            alt="Logo Baba TJBA"
            width={120}
            height={140}
            className="mb-4 h-auto w-24"
            priority
          />
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-white">
            Entrar
          </h1>
          <p className="mt-1 text-sm font-medium text-[var(--baba-yellow)]">
            Telefone + PIN
          </p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-left text-sm font-semibold text-white">
            Telefone (com DDD)
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="71999990000"
              className="rounded-md border-2 border-white/40 bg-white px-3 py-3 text-base font-bold text-[var(--baba-ink)] outline-none focus:border-[var(--baba-yellow)]"
              {...register("phone")}
            />
            {errors.phone && (
              <span className="text-xs font-bold text-[var(--baba-yellow)]">
                {errors.phone.message}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1 text-left text-sm font-semibold text-white">
            PIN / senha
            <input
              type="password"
              autoComplete="current-password"
              placeholder="••••"
              className="rounded-md border-2 border-white/40 bg-white px-3 py-3 text-base font-bold text-[var(--baba-ink)] outline-none focus:border-[var(--baba-yellow)]"
              {...register("password")}
            />
            {errors.password && (
              <span className="text-xs font-bold text-[var(--baba-yellow)]">
                {errors.password.message}
              </span>
            )}
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 rounded-md bg-[var(--baba-yellow)] px-4 py-3 text-base font-extrabold text-[var(--baba-blue-deep)] transition hover:brightness-105 disabled:opacity-60"
          >
            {isSubmitting ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
