export type Birthday = { day: number; month: number };

export const BIRTHDAY_MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

// Sem ano: 29 de fevereiro é aceito para quem nasceu em ano bissexto.
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function daysInBirthdayMonth(month: number): number {
  return Number.isInteger(month) ? (DAYS_IN_MONTH[month - 1] ?? 0) : 0;
}

export function isValidBirthday(day: number, month: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= daysInBirthdayMonth(month);
}
