"use client";

import { UserRole } from "@baba-tjba/shared";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { FeatureCard } from "@/components/feature-card";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { cn } from "@/lib/utils";
import { apiTidesNow } from "@/lib/api";

export default function Home() {
  const { ready, user, accessToken } = useRequireAuth();
  const isDiretoria = user?.role === UserRole.DIRETORIA;
  const tidesQuery = useQuery({
    queryKey: ["tides-now"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiTidesNow(accessToken!),
  });

  if (!ready || !user) {
    return <LoadingScreen />;
  }

  return (
    <AppShell>
      <div className="flex flex-col items-center text-center">
        <Image
          src="/logo-baba-tjba.png"
          alt="Logo Baba Amigos do TJBA"
          width={180}
          height={210}
          priority
          className="mb-4 h-auto w-36 drop-shadow-md"
        />
        <PageHeader
          className="w-full max-w-md flex-col items-center text-center"
          title={`Olá, ${user.name}`}
          description="Futebol é amizade. Marés, presença e times azul/amarelo em Piatã."
        />
        <p className="mt-1 font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-[0.2em] text-baba-blue">
          Desde 1991 · Praia de Piatã
        </p>

        {tidesQuery.data && (
          <FeatureCard
            className="mt-6 w-full max-w-md text-left"
            href="/mares"
            title="Maré agora em Piatã"
            description={tidesQuery.data.trendLabel}
          >
            {tidesQuery.data.nextEvent && (
              <p className="px-6 pb-4 text-xs font-semibold text-muted-foreground">
                Próxima{" "}
                {tidesQuery.data.nextEvent.kind === "HIGH" ? "alta" : "baixa"} às{" "}
                {tidesQuery.data.nextEvent.time} ·{" "}
                {tidesQuery.data.nextEvent.level.toFixed(2)} m
              </p>
            )}
          </FeatureCard>
        )}

        <div className="mt-8 grid w-full max-w-md gap-3 sm:grid-cols-2">
          <Link
            href="/partidas"
            className={cn(
              buttonVariants({ size: "lg" }),
              "min-h-11 justify-center font-extrabold sm:col-span-2",
            )}
          >
            Partidas e presença
          </Link>
          <Link
            href="/mares"
            className={cn(
              buttonVariants({ variant: "secondary", size: "lg" }),
              "min-h-11 justify-center font-extrabold sm:col-span-2",
            )}
          >
            Tábua das marés
          </Link>
          {isDiretoria && (
            <Link
              href="/financeiro"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "min-h-11 justify-center border-baba-blue font-extrabold text-baba-blue sm:col-span-2",
              )}
            >
              Financeiro
            </Link>
          )}
        </div>
      </div>
    </AppShell>
  );
}