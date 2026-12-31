export function playerPitchLabel(player: {
  displayName: string;
  shirtNumber?: number | null;
}): string {
  return player.shirtNumber != null
    ? `${player.shirtNumber}. ${player.displayName}`
    : player.displayName;
}
