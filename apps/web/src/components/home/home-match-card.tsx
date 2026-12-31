import { MatchStatus, MatchType } from "@baba-tjba/shared";
import { ArrowRight, CheckCircle2, ChevronRight, MapPin, Shirt } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ClubCrest, baviClub, teamName } from "@/components/bavi/bavi-teams";
import { CreateMatchSheet } from "@/components/create-match-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { MatchScoreboard, PublicMatch } from "@/lib/api";
import { homeMatchAction } from "@/lib/home-match";
import { cn } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Bahia",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const timeFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Bahia",
  hour: "2-digit",
  minute: "2-digit",
});

const stages: Record<string, string> = {
  [MatchStatus.LIVE]: "Ao vivo",
  [MatchStatus.PICKING]: "Bate em andamento",
  [MatchStatus.ATTENDANCE]: "Presença aberta",
  [MatchStatus.DRAFT]: "Partida confirmada",
};

function Team({ color }: { color: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1.5 text-center font-bold leading-tight">
      {baviClub(color) ? (
        <ClubCrest club={color} size={44} />
      ) : (
        <Shirt
          aria-hidden
          strokeWidth={1.4}
          className={cn("size-11 stroke-baba-ink", color === "BLUE" ? "fill-baba-blue" : "fill-baba-yellow")}
        />
      )}
      {teamName(color)}
    </span>
  );
}

type ScoreProps = {
  score?: MatchScoreboard;
  loading: boolean;
};

function Score({ score, loading }: ScoreProps) {
  if (loading) {
    return <Skeleton role="status" aria-label="Carregando placar" className="h-20 motion-reduce:animate-none" />;
  }
  if (!score) return <p className="py-3 text-center">Placar indisponível no momento.</p>;

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 text-baba-ink" aria-live="polite">
      <Team color={score.blueTeamColor} />
      <span className="flex items-center gap-2 font-[family-name:var(--font-display)] text-4xl font-extrabold tabular-nums sm:text-5xl">
        {score.blueScore}
        <span className="text-2xl text-muted-foreground">×</span>
        {score.yellowScore}
      </span>
      <Team color={score.yellowTeamColor} />
    </div>
  );
}

export function LastResult({ match, ...score }: ScoreProps & { match: PublicMatch }) {
  return (
    <Link
      href={homeMatchAction(match, false).href}
      className="block rounded-xl border border-border p-4 hover:bg-secondary focus-visible:outline-3 focus-visible:outline-baba-blue"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">Último resultado</h3>
          <time className="text-muted-foreground" dateTime={match.startsAt}>
            {new Date(match.startsAt).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}
          </time>
        </div>
        <ChevronRight aria-hidden className="shrink-0 text-baba-blue" />
      </div>
      <Score {...score} />
    </Link>
  );
}

type MatchCardProps = {
  match: PublicMatch | null;
  loading: boolean;
  error: boolean;
  isDiretoria: boolean;
  personalNote?: string;
  liveScore: ScoreProps;
};

export function HomeMatchCard({
  match,
  loading,
  error,
  isDiretoria,
  personalNote,
  liveScore,
}: MatchCardProps) {
  const live = match?.status === MatchStatus.LIVE;
  const action = match
    ? homeMatchAction(match, isDiretoria)
    : { href: "/partidas", label: "Ver partidas" };
  const start = match && new Date(match.startsAt);

  return (
    <section
      aria-label="Partida em destaque"
      className="overflow-hidden rounded-3xl bg-baba-blue-deep text-white shadow-md"
    >
      <div className="relative h-28 sm:h-44">
        <Image
          src="/banner-praia-piata-bg.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 600px, 100vw"
          className="object-cover object-[center_39%]"
        />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-baba-yellow" />
      </div>
      <div className="relative px-5 pb-5 sm:px-7 sm:pb-7">
        {loading ? (
          <div role="status" aria-label="Carregando partidas" className="space-y-4 pt-7">
            <Skeleton className="h-9 w-4/5 bg-white/20 motion-reduce:animate-none" />
            <Skeleton className="h-6 w-1/2 bg-white/20 motion-reduce:animate-none" />
            <Skeleton className="h-13 bg-white/20 motion-reduce:animate-none" />
          </div>
        ) : (
          <>
            {match && start ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <span className="relative -top-5 -mb-2 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-bold leading-tight text-baba-blue-deep shadow-sm">
                    {live && <span aria-hidden className="size-2.5 rounded-full bg-red-600" />}
                    {stages[match.status]}
                  </span>
                  <span aria-hidden className="mr-1 flex -skew-x-[25deg] gap-1">
                    <span className="h-5 w-2 bg-baba-yellow" />
                    <span className="h-5 w-2 bg-baba-yellow" />
                    <span className="h-5 w-2 bg-baba-yellow" />
                  </span>
                </div>
                <h2 className="text-lg font-bold text-blue-100">
                  {match.title || (match.type === MatchType.BAVI ? "BaVi" : "Baba TJBA")}
                </h2>
                <time
                  dateTime={match.startsAt}
                  className="mt-1 block text-balance font-[family-name:var(--font-display)] text-[2rem] font-extrabold leading-[1.1] first-letter:uppercase sm:text-4xl"
                >
                  {dateFormat.format(start)}{" "}
                  <span className="inline-block text-baba-yellow">às {timeFormat.format(start)}</span>
                </time>
                <p className="mt-3 flex items-start gap-2">
                  <MapPin aria-hidden className="mt-0.5 size-5 shrink-0" />
                  {match.location}
                </p>
                {personalNote && (
                  <p className="mt-2 flex items-start gap-2 font-bold">
                    <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-baba-yellow" />
                    {personalNote}
                  </p>
                )}
                {live && (
                  <div className="mt-4 rounded-2xl bg-white px-2 py-4 text-baba-ink">
                    <Score {...liveScore} />
                  </div>
                )}
              </>
            ) : (
              <div className="pt-6">
                <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold">
                  {error ? "Não foi possível carregar a agenda" : "Nenhuma partida marcada"}
                </h2>
                {!error && isDiretoria && (
                  <div className="mt-4 hidden md:block [&_button]:min-h-12 [&_button]:text-base">
                    <CreateMatchSheet variant="header" />
                  </div>
                )}
              </div>
            )}
            <Link
              href={action.href}
              className={cn(
                "mt-5 flex min-h-13 items-center justify-center gap-3 rounded-xl px-3 py-3 text-center text-lg font-bold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white",
                !match && isDiretoria && !error
                  ? "border-2 border-white/60 hover:bg-white/10"
                  : "bg-baba-yellow text-baba-blue-deep hover:bg-yellow-300",
              )}
            >
              {action.label}
              <ArrowRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
