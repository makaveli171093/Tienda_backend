const FAKE_PATTERNS = [
  /^(\d)\1{6,}$/, // 00000000, 11111111, 99999999
  /^(01234567|12345678|23456789|87654321|98765432)$/,
];

export interface NormalizedPhoneResult {
  valid: boolean;
  normalized: string;
  reason?: string;
}

/**
 * Normaliza un número de celular a formato E.164 (por defecto +591 Bolivia)
 * y rechaza patrones evidentemente falsos para mitigar pedidos de burla.
 */
export function normalizeAndValidatePhone(
  rawPhone: string,
  defaultCountryCode = '+591',
): NormalizedPhoneResult {
  const trimmed = rawPhone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');

  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return { valid: false, normalized: '', reason: 'Longitud de número inválida.' };
  }

  let normalized: string;
  let localPart: string;

  if (hasPlus) {
    normalized = `+${digitsOnly}`;
    localPart = digitsOnly.slice(-8);
  } else if (defaultCountryCode === '+591' && digitsOnly.length === 8) {
    // Celulares en Bolivia empiezan con 6 o 7 y tienen 8 dígitos
    if (!/^[67]\d{7}$/.test(digitsOnly)) {
      return {
        valid: false,
        normalized: '',
        reason: 'En Bolivia el número de celular debe tener 8 dígitos y comenzar con 6 o 7.',
      };
    }
    normalized = `+591${digitsOnly}`;
    localPart = digitsOnly;
  } else if (defaultCountryCode === '+591' && digitsOnly.startsWith('591') && digitsOnly.length === 11) {
    localPart = digitsOnly.slice(3);
    if (!/^[67]\d{7}$/.test(localPart)) {
      return {
        valid: false,
        normalized: '',
        reason: 'Número de celular boliviano inválido.',
      };
    }
    normalized = `+${digitsOnly}`;
  } else {
    const cleanPrefix = defaultCountryCode.replace(/\D/g, '');
    normalized = `+${cleanPrefix}${digitsOnly}`;
    localPart = digitsOnly;
  }

  for (const pattern of FAKE_PATTERNS) {
    if (pattern.test(localPart)) {
      return { valid: false, normalized: '', reason: 'El número de celular ingresado no es válido.' };
    }
  }

  return { valid: true, normalized };
}
