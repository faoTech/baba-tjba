export function isMatchClosed(status: string | null | undefined) {
  return status === "FINISHED";
}

export function isMatchFinalized(status: string | null | undefined) {
  return status === "FINALIZED";
}

export function isMatchScoreboardOpen(status: string | null | undefined) {
  return status === "LIVE" || status === "FINALIZED" || status === "FINISHED";
}

export function canEditMatchScoreboard(status: string | null | undefined) {
  return status === "LIVE" || status === "FINALIZED";
}

export function canEditAttendance(status: string | null | undefined) {
  return Boolean(
    status &&
      status !== "DRAFT" &&
      status !== "FINALIZED" &&
      status !== "FINISHED" &&
      status !== "CANCELLED",
  );
}

export function canEditMatchDetails(status: string | null | undefined) {
  return Boolean(
    status &&
      status !== "FINALIZED" &&
      status !== "FINISHED" &&
      status !== "CANCELLED",
  );
}

export function matchReadonlyMessage(status: string | null | undefined) {
  if (status === "FINISHED") {
    return "Partida encerrada. Os dados estão só para consulta.";
  }
  if (status === "FINALIZED") {
    return "Partida finalizada. Votação e súmula abertas.";
  }
  return null;
}
