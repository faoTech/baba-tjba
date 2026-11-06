"use client";

import { PITCH_433_LAYOUT } from "@baba-tjba/shared";
import type { PublicMatchPlayer } from "@/lib/api";

type PitchBoardProps = {
  teamLabel: string;
  teamColor: string;
  players: PublicMatchPlayer[];
  accent: "blue" | "yellow";
};

export function PitchBoard({
  teamLabel,
  teamColor,
  players,
  accent,
}: PitchBoardProps) {
  const bySlot = new Map(
    players.filter((p) => p.slot).map((p) => [p.slot as string, p]),
  );
  const bench = players.filter((p) => !p.slot);
  const chip =
    accent === "blue"
      ? "bg-[var(--baba-blue)] text-white"
      : "bg-[var(--baba-yellow)] text-[var(--baba-blue-deep)]";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[var(--baba-blue)]">
          {teamLabel}
        </h3>
        <span className={`rounded-md px-2 py-1 text-xs font-extrabold ${chip}`}>
          {teamColor}
        </span>
      </div>

      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border-4 border-white shadow-inner">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, #1a7a3a 0%, #14632f 50%, #1a7a3a 100%)",
          }}
        />
        <div className="absolute inset-x-[8%] top-[4%] bottom-[4%] rounded-sm border-2 border-white/70" />
        <div className="absolute left-1/2 top-[4%] h-[18%] w-[40%] -translate-x-1/2 border-2 border-white/70" />
        <div className="absolute left-1/2 bottom-[4%] h-[18%] w-[40%] -translate-x-1/2 border-2 border-white/70" />
        <div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70" />
        <div className="absolute inset-x-[8%] top-1/2 border-t-2 border-white/70" />

        {PITCH_433_LAYOUT.map((slot) => {
          const player = bySlot.get(slot.id);
          return (
            <div
              key={slot.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            >
              <div
                className={`flex min-w-[4.5rem] max-w-[5.5rem] flex-col items-center rounded-md px-1.5 py-1 text-center shadow ${
                  player
                    ? chip
                    : "border border-dashed border-white/70 bg-black/25 text-white/80"
                }`}
              >
                <span className="text-[10px] font-bold uppercase opacity-80">
                  {slot.label}
                </span>
                <span className="truncate text-[11px] font-extrabold leading-tight">
                  {player ? player.displayName.split(" ")[0] : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {bench.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-extrabold uppercase text-[var(--baba-blue)]">
            Reservas
          </p>
          <div className="flex flex-wrap gap-1">
            {bench.map((p) => (
              <span
                key={p.id}
                className={`rounded-md px-2 py-1 text-xs font-bold ${chip}`}
              >
                {p.displayName}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
