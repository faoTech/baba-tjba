export type MatchStepId =
  | "informacao"
  | "presenca"
  | "capitaes"
  | "bate"
  | "jogo";

const OPEN_STATUSES = new Set([
  "ATTENDANCE",
  "PICKING",
  "LIVE",
  "FINALIZED",
  "FINISHED",
]);

export function matchStepUnlocked(
  status: string | null | undefined,
  step: MatchStepId,
): boolean {
  if (step === "informacao" || step === "presenca") return true;
  if (!status || status === "CANCELLED") return false;
  if (step === "capitaes") return OPEN_STATUSES.has(status);
  if (step === "bate") {
    return (
      status === "PICKING" ||
      status === "LIVE" ||
      status === "FINALIZED" ||
      status === "FINISHED"
    );
  }
  return (
    status === "LIVE" || status === "FINALIZED" || status === "FINISHED"
  );
}

export function matchStepLockReason(step: MatchStepId): string {
  if (step === "capitaes") return "Libera depois de abrir a presença";
  if (step === "bate") return "Libera depois de iniciar o bate de times";
  if (step === "jogo") return "Libera depois de começar o jogo";
  return "Etapa ainda indisponível";
}

export function currentMatchHref(
  matchId: string,
  status: string | null | undefined,
): string {
  const base = `/partidas/${matchId}`;
  if (status === "LIVE" || status === "FINALIZED" || status === "FINISHED") {
    return `${base}/jogo`;
  }
  if (status === "PICKING") return `${base}/escalacao`;
  if (status === "ATTENDANCE") return `${base}/capitaes`;
  return base;
}

export function buildMatchSteps(
  matchId: string,
  status: string | null | undefined,
  active: MatchStepId,
) {
  const base = `/partidas/${matchId}`;
  const afterPicking =
    status === "LIVE" || status === "FINALIZED" || status === "FINISHED";
  const presenceOpen = Boolean(status && status !== "DRAFT");
  const items: {
    id: MatchStepId;
    label: string;
    href: string;
    done: boolean;
  }[] = [
    {
      id: "informacao",
      label: "Geral",
      href: base,
      done: true,
    },
    {
      id: "presenca",
      label: "Presença",
      href: `${base}/presenca`,
      done: presenceOpen,
    },
    {
      id: "capitaes",
      label: "Capitães",
      href: `${base}/capitaes`,
      done: status === "PICKING" || afterPicking,
    },
    {
      id: "bate",
      label: "Bate",
      href: `${base}/escalacao`,
      done: afterPicking,
    },
    {
      id: "jogo",
      label: "Jogo",
      href: `${base}/jogo`,
      done: status === "FINISHED",
    },
  ];

  return items.map((item) => ({
    ...item,
    active: item.id === active,
    locked: !matchStepUnlocked(status, item.id),
    lockedReason: matchStepLockReason(item.id),
  }));
}
