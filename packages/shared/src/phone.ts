/** Digits only from a phone-like string. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Normalize BR phone to E.164 (+55...).
 * Accepts: 11999999999, 5511999999999, +55 11 99999-9999
 */
export function normalizeBrPhone(input: string): string {
  let digits = digitsOnly(input);

  if (digits.startsWith('55') && digits.length >= 12) {
    // already with country code
  } else if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }

  if (digits.length < 12 || digits.length > 13 || !digits.startsWith('55')) {
    throw new Error('Telefone inválido. Use DDD + número (ex: 71999999999).');
  }

  return `+${digits}`;
}

export function isValidBrPhone(input: string): boolean {
  try {
    normalizeBrPhone(input);
    return true;
  } catch {
    return false;
  }
}
