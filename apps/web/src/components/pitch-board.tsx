"use client";

import { pitchLayoutForTactic } from "@baba-tjba/shared";
import { ClubCrest, baviClub } from "@/components/bavi/bavi-teams";
import type { PositionFitLevel } from "@/lib/api";
import type { PublicMatchPlayer } from "@/lib/api";
import { cn } from "@/lib/utils";

type PitchBoardProps = {
  teamLabel: string;
  teamColor: string;
  tactic: string;
  players: PublicMatchPlayer[];
  accent: "blue" | "yellow";
  selectedSlotId?: string | null;
  openSlotIds?: string[];
  onSlotClick?: (slotId: string) => void;
  interactive?: boolean;
  /** Posições ocupadas apenas no preview (ex.: capitão antes de confirmar). */
  previewOccupants?: { slotId: string; displayName: string }[];
};

function fitRing(level?: PositionFitLevel) {
  if (level === "ideal") return "ring-2 ring-green-400";
  if (level === "ok") return "ring-2 ring-amber-400";
  if (level === "mismatch") return "ring-2 ring-red-400";
  return "";
}

export function PitchBoard({
  teamLabel,
  teamColor,
  tactic,
  players,
  accent,
  selectedSlotId,
  openSlotIds,
  onSlotClick,
  interactive,
  previewOccupants,
}: PitchBoardProps) {
  const layout = pitchLayoutForTactic(tactic);
  const bySlot = new Map(
    players.filter((p) => p.slot).map((p) => [p.slot as string, p]),
  );
  for (const ghost of previewOccupants ?? []) {
    if (!bySlot.has(ghost.slotId)) {
      bySlot.set(ghost.slotId, {
        id: `preview-${ghost.slotId}`,
        matchId: "",
        attendanceId: "",
        team: "",
        isStarter: true,
        slot: ghost.slotId,
        pickOrder: 0,
        displayName: ghost.displayName,
        kind: "MEMBER",
        fitLevel: "unknown",
      });
    }
  }
  const bench = players.filter((p) => !p.slot);
  const club = baviClub(teamColor);
  const heading = club && /^Time /.test(teamLabel) && teamLabel !== "Time da vez" ? club.name : teamLabel;
  const chip =
    club?.chip ??
    (accent === "blue"
      ? "bg-baba-blue text-white"
      : "bg-baba-yellow text-baba-blue-deep");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className={cn("flex items-center gap-2 font-[family-name:var(--font-display)] text-lg font-extrabold", club?.text ?? "text-baba-blue")}>
          <ClubCrest club={teamColor} size={32} />
          {heading}
        </h3>
        <span className={cn("rounded-md px-2 py-1 text-xs font-extrabold", chip)}>
          {heading === club?.name ? tactic : `${club?.name ?? teamColor} · ${tactic}`}
        </span>
      </div>

      <div className={cn("relative aspect-[3/4] w-full overflow-hidden rounded-xl border-4 shadow-inner", club?.border ?? "border-white")}>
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

        {layout.map((slot) => {
          const player = bySlot.get(slot.id);
          const isOpen = openSlotIds?.includes(slot.id);
          const isSelected = selectedSlotId === slot.id;
          const clickable = interactive && isOpen && !player;
          return (
            <button
              key={slot.id}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onSlotClick?.(slot.id)}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2",
                clickable && "cursor-pointer",
              )}
              style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            >
              <div
                className={cn(
                  "flex min-w-[4.5rem] max-w-[5.5rem] flex-col items-center rounded-md px-1.5 py-1 text-center shadow transition",
                  player
                    ? cn(chip, fitRing(player.fitLevel))
                    : isSelected
                      ? "border-2 border-baba-yellow bg-baba-yellow/90 text-baba-blue-deep"
                      : isOpen
                        ? "border-2 border-white bg-white/90 text-baba-blue animate-pulse"
                        : "border border-dashed border-white/70 bg-black/25 text-white/80",
                )}
              >
                <span className="text-[10px] font-bold uppercase opacity-80">
                  {slot.label}
                </span>
                <span className="truncate text-[11px] font-extrabold leading-tight">
                  {player ? player.displayName.split(" ")[0] : "—"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {bench.length > 0 && (
        <p className="text-xs font-semibold text-muted-foreground">
          Banco: {bench.map((p) => p.displayName).join(", ")}
        </p>
      )}
    </div>
  );
}