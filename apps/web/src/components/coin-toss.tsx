"use client";

import { useState } from "react";
import { ClubCrest, baviClub } from "@/components/bavi/bavi-teams";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CoinTossProps = {
  blueLabel: string;
  yellowLabel: string;
  winnerTeam: string | null;
  blueTeamColor: string;
  yellowTeamColor: string;
  disabled?: boolean;
  onToss: () => Promise<{ firstPickTeam: string | null }>;
};

export function CoinToss({
  blueLabel,
  yellowLabel,
  winnerTeam,
  blueTeamColor,
  yellowTeamColor,
  disabled,
  onToss,
}: CoinTossProps) {
  const [spinning, setSpinning] = useState(false);
  const [localWinner, setLocalWinner] = useState<string | null>(winnerTeam);

  async function toss() {
    setSpinning(true);
    try {
      const result = await onToss();
      setLocalWinner(result.firstPickTeam);
    } finally {
      setTimeout(() => setSpinning(false), 1200);
    }
  }

  const display = localWinner ?? winnerTeam;
  const club = spinning ? null : baviClub(display);

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-baba-blue/20 bg-card p-6">
      <div
        className={cn(
          "flex h-24 w-24 items-center justify-center rounded-full border-4 border-baba-yellow text-sm font-extrabold shadow-lg transition-transform duration-1000",
          spinning && "animate-spin",
          club
            ? "border-white"
            : display === blueTeamColor
            ? "bg-baba-blue text-white"
            : display === yellowTeamColor
              ? "bg-baba-yellow text-baba-blue-deep"
              : "bg-muted text-muted-foreground",
        )}
        style={club ? { background: club.background } : undefined}
      >
        {spinning ? "…" : club ? <ClubCrest club={display} size={60} /> : display ? "🪙" : "?"}
      </div>
      {display ? (
        <p className="text-center text-sm font-bold text-baba-blue">
          {display === blueTeamColor ? blueLabel : yellowLabel} escolhe primeiro
          no bate.
        </p>
      ) : (
        <p className="text-center text-sm font-medium text-muted-foreground">
          Sorteie para definir quem começa escolhendo jogadores.
        </p>
      )}
      <Button
        type="button"
        disabled={disabled || spinning || Boolean(display)}
        onClick={() => void toss()}
        className="min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
      >
        Jogar moeda
      </Button>
    </div>
  );
}