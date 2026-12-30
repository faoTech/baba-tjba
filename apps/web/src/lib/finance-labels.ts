export const FEE_STATUS_LABEL: Record<string, string> = {
  PAID: "Pago",
  PENDING: "Pendente",
  OVERDUE: "Atrasado",
};

export const GUEST_FEE_STATUS_LABEL: Record<string, string> = {
  PAID: "Pago",
  PENDING: "Pendente",
  EXEMPT: "Isento",
};

export const ACCOUNT_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Ativo",
  BANNED: "Banido",
  CANCELLED: "Cancelado",
  MEMBERSHIP_FROZEN: "Matrícula congelada",
};

export function accountStatusClass(status: string): string {
  if (status === "BANNED") return "bg-red-100 text-red-900";
  if (status === "CANCELLED") return "bg-slate-200 text-slate-900";
  if (status === "MEMBERSHIP_FROZEN") return "bg-sky-100 text-sky-950";
  return "bg-emerald-100 text-emerald-900";
}

export const ROLE_LABEL: Record<string, string> = {
  ASSOCIADO: "Associado",
  SOCIO_TORCEDOR: "Sócio-torcedor",
  GOLEIRO: "Goleiro",
  DIRETORIA: "Diretoria",
};

export function feeStatusClass(status: string): string {
  if (status === "PAID") return "bg-emerald-100 text-emerald-900";
  if (status === "OVERDUE") return "bg-red-100 text-red-900";
  if (status === "EXEMPT") return "bg-baba-yellow/40 text-baba-blue-deep";
  return "bg-amber-100 text-amber-950";
}
