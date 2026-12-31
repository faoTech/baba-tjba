import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BaviClub = "BAHIA" | "VITORIA";

export const BAVI_CLUBS: Record<
  BaviClub,
  {
    name: string;
    nickname: string;
    crest: string;
    background: string;
    stripe: string;
    chip: string;
    border: string;
    text: string;
  }
> = {
  BAHIA: {
    name: "Bahia",
    nickname: "Esquadrão de Aço",
    crest: "/escudos/bahia.svg",
    background: "linear-gradient(160deg, #006cb5 0%, #004a85 60%, #00305c 100%)",
    stripe: "linear-gradient(90deg, #006cb5 0 33.3%, #ffffff 33.3% 66.6%, #ed3237 66.6%)",
    chip: "border-b-2 border-[#ed3237] bg-[#006cb5] text-white",
    border: "border-[#006cb5]",
    text: "text-[#005a9c]",
  },
  VITORIA: {
    name: "Vitória",
    nickname: "Leão da Barra",
    crest: "/escudos/vitoria.svg",
    background:
      "linear-gradient(rgba(0,0,0,.25), rgba(0,0,0,.25)), repeating-linear-gradient(180deg, #c8101a 0 28px, #151515 28px 56px)",
    stripe: "repeating-linear-gradient(90deg, #111111 0 16px, #e30613 16px 32px)",
    chip: "border-b-2 border-black bg-[#d10a17] text-white",
    border: "border-[#d10a17]",
    text: "text-[#c00a16]",
  },
};

export function baviClub(team?: string | null) {
  return team === "BAHIA" || team === "VITORIA" ? BAVI_CLUBS[team] : null;
}

const TEAM_LABELS: Record<string, string> = {
  BLUE: "Time Azul",
  YELLOW: "Time Amarelo",
};

export function teamName(team: string | null | undefined, fallback = team ?? "") {
  if (!team) return fallback;
  return baviClub(team)?.name ?? TEAM_LABELS[team] ?? fallback;
}

export function teamTitle(team: string | null | undefined, fallback = team ?? "") {
  const name = teamName(team, fallback);
  return baviClub(team) ? `Time ${name}` : name;
}

export function isBaviMatchup(left?: string | null, right?: string | null) {
  return Boolean(baviClub(left) && baviClub(right));
}

export function ClubCrest({
  club,
  size = 32,
  decorative = true,
  className,
}: {
  club: string | null | undefined;
  size?: number;
  decorative?: boolean;
  className?: string;
}) {
  const info = baviClub(club);
  if (!info) return null;
  return (
    <Image
      src={info.crest}
      alt={decorative ? "" : `Escudo do ${info.name}`}
      width={size}
      height={size}
      unoptimized
      loading="eager"
      className={cn("shrink-0 object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}

type Side = { club: string; detail?: ReactNode };

function MatchupSide({ side, compact, right }: { side: Side; compact: boolean; right?: boolean }) {
  const info = baviClub(side.club)!;
  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col items-center justify-start gap-1 px-3 text-center",
        !compact && (right ? "pl-8 sm:pl-3" : "pr-8 sm:pr-3"),
        compact ? "py-4" : "py-6",
      )}
      style={{ background: info.background }}
    >
      <ClubCrest club={side.club} size={compact ? 56 : 84} className="drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]" />
      <p className={cn("font-[family-name:var(--font-display)] font-extrabold uppercase leading-tight", compact ? "text-lg" : "text-2xl")}>
        {info.name}
      </p>
      {!compact && <p className="text-[11px] font-bold text-white/85">{info.nickname}</p>}
      {side.detail && <div className="max-w-full text-xs font-bold">{side.detail}</div>}
    </div>
  );
}

export function BaviMatchup({
  left = { club: "BAHIA" },
  right = { club: "VITORIA" },
  center = "×",
  label,
  compact = false,
  className,
}: {
  left?: Side;
  right?: Side;
  center?: ReactNode;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative grid grid-cols-2 overflow-hidden rounded-2xl text-white shadow-lg", className)}>
      {label && (
        <p className="col-span-2 bg-baba-ink px-3 py-2 text-center text-md font-extrabold uppercase tracking-widest">
          {label}
        </p>
      )}
      <MatchupSide side={left} compact={compact} />
      <MatchupSide side={right} compact={compact} right />
      <div
        className={cn(
          "absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center whitespace-nowrap rounded-full bg-white font-[family-name:var(--font-display)] font-extrabold text-baba-ink shadow-md",
          compact ? "top-11 h-9 min-w-9 px-2 text-lg" : "top-[66px] h-11 min-w-11 px-2.5 text-xl sm:h-12 sm:min-w-12 sm:px-3 sm:text-2xl",
        )}
      >
        {center}
      </div>
      
    </div>
  );
}
