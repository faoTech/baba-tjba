import { ChevronRight, Waves } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ClubCrest } from "@/components/bavi/bavi-teams";
import type { PublicUser, TideNow } from "@/lib/api";
import { navItemsForUser } from "@/lib/nav-config";

function tideSummary(tide: TideNow) {
  const next = tide.nextEvent;
  if (!next || !tide.trend) return tide.trendLabel;
  const trend = tide.trend === "RISING" ? "Enchendo" : "Vazando";
  const day = next.day === tide.today?.day ? "" : " amanhã";
  return `${trend} · ${next.kind === "HIGH" ? "Alta" : "Baixa"}${day} às ${next.time}`;
}

export function CurrentTide({ tide, loading }: { tide?: TideNow; loading: boolean }) {
  return (
    <Link
      href="/mares"
      className="flex min-h-12 items-center gap-3 rounded-2xl border border-blue-200 bg-secondary p-4 text-baba-blue-deep hover:border-baba-blue focus-visible:outline-3 focus-visible:outline-baba-blue sm:p-5"
    >
      <Waves className="size-8 shrink-0 text-baba-blue" aria-hidden />
      <div className="flex-1">
        <h2 className="text-lg font-bold leading-tight">Maré agora em Piatã</h2>
        <p className="mt-1 leading-snug">
          {tide ? tideSummary(tide) : loading ? "Carregando maré…" : "Maré indisponível no momento."}
        </p>
      </div>
      <ChevronRight className="shrink-0" aria-hidden />
    </Link>
  );
}

export function GroupSummary({
  user,
  showMatches,
  children,
}: {
  user: PublicUser;
  showMatches: boolean;
  children: ReactNode;
}) {
  const shortcuts = navItemsForUser(user).filter(
    ({ href }) =>
      (showMatches && href === "/partidas") ||
      href === "/bavi" ||
      href === "/rankings" ||
      href === "/financeiro",
  );
  return (
    <section className="rounded-3xl border border-border bg-white px-4 py-3 text-baba-ink shadow-sm sm:px-5">
      <h2 className="mb-2 font-[family-name:var(--font-display)] text-3xl font-extrabold text-baba-blue-deep">
        No grupo
      </h2>
      {children}
      <ul className="mt-1 divide-y divide-border">
        {shortcuts.map(({ href, icon: Icon, label }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-16 items-center gap-3 rounded-lg px-1 py-2 font-bold hover:bg-secondary focus-visible:outline-3 focus-visible:outline-baba-blue"
            >
              <span className="flex size-10 shrink-0 items-center justify-center text-baba-blue">
                {href === "/bavi" ? (
                  <>
                    <ClubCrest club="BAHIA" size={25} className="-mt-2" />
                    <ClubCrest club="VITORIA" size={25} className="mt-2 -ml-2" />
                  </>
                ) : (
                  <Icon className="size-6" aria-hidden />
                )}
              </span>
              {href === "/partidas" ? "Todas as partidas" : label}
              <ChevronRight aria-hidden className="ml-auto size-5 shrink-0 text-baba-blue" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
