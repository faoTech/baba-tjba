import { AccountActionType, AccountStatus } from './enums';

export const ACCOUNT_STATUS_LABELS_PT: Record<AccountStatus, string> = {
  [AccountStatus.ACTIVE]: 'Ativo',
  [AccountStatus.BANNED]: 'Banido',
  [AccountStatus.CANCELLED]: 'Cancelado',
  [AccountStatus.MEMBERSHIP_FROZEN]: 'Matrícula congelada',
};

export const ACCOUNT_ACTION_LABELS_PT: Record<AccountActionType, string> = {
  [AccountActionType.BAN]: 'Banimento',
  [AccountActionType.CANCEL]: 'Cancelamento',
  [AccountActionType.FREEZE_MEMBERSHIP]: 'Congelamento de matrícula',
  [AccountActionType.REACTIVATE]: 'Reativação',
};

export const ACCOUNT_ACTION_HINTS_PT: Record<AccountActionType, string> = {
  [AccountActionType.BAN]:
    'Decisão da diretoria por má conduta, indisciplina ou motivo equivalente.',
  [AccountActionType.CANCEL]: 'Pedido de desligamento do baba.',
  [AccountActionType.FREEZE_MEMBERSHIP]:
    'Saída temporária, em geral por viagem, trabalho ou departamento médico.',
  [AccountActionType.REACTIVATE]:
    'A conta volta a ficar ativa e a cobrança retoma a partir deste mês.',
};

export function accountStatusLabel(status: string): string {
  return ACCOUNT_STATUS_LABELS_PT[status as AccountStatus] ?? status;
}

export function accountActionLabel(action: string): string {
  return ACCOUNT_ACTION_LABELS_PT[action as AccountActionType] ?? action;
}

export function accountAccessMessage(status: string): string {
  if (status === AccountStatus.BANNED) {
    return 'Conta banida. Fale com a diretoria.';
  }
  if (status === AccountStatus.CANCELLED) {
    return 'Matrícula cancelada. Fale com a diretoria.';
  }
  if (status === AccountStatus.MEMBERSHIP_FROZEN) {
    return 'Matrícula congelada. Fale com a diretoria.';
  }
  return 'Usuário inativo';
}

export function statusFromAccountAction(
  action: AccountActionType,
): AccountStatus {
  if (action === AccountActionType.BAN) return AccountStatus.BANNED;
  if (action === AccountActionType.CANCEL) return AccountStatus.CANCELLED;
  if (action === AccountActionType.FREEZE_MEMBERSHIP) {
    return AccountStatus.MEMBERSHIP_FROZEN;
  }
  return AccountStatus.ACTIVE;
}
