/** Mínimo de contraseñas nuevas. Debe coincidir con PASSWORD_MIN_LENGTH del backend. */
export const PASSWORD_MIN_LENGTH = 8;

export type StrengthLevel = 'empty' | 'weak' | 'fair' | 'strong';

export interface PasswordStrength {
  level: StrengthLevel;
  /** Barras llenas de 3. */
  bars: 0 | 1 | 2 | 3;
  /** Texto para mostrar: el estado nunca se comunica solo con color. */
  text: string;
}

/**
 * Medidor rojo / ámbar / verde (§3 Registro). Es una guía visual, no una garantía: la regla
 * que se hace cumplir es el mínimo de 8 caracteres (y 72 bytes) que valida el backend.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { level: 'empty', bars: 0, text: 'Mínimo 8 caracteres.' };
  if (password.length < PASSWORD_MIN_LENGTH) {
    return {
      level: 'weak',
      bars: 1,
      text: `Muy corta: faltan ${PASSWORD_MIN_LENGTH - password.length} caracteres.`,
    };
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (password.length >= 12 && classes >= 3) {
    return { level: 'strong', bars: 3, text: 'Segura.' };
  }
  if (classes >= 2) return { level: 'fair', bars: 2, text: 'Aceptable. Añade más caracteres para reforzarla.' };
  return { level: 'weak', bars: 1, text: 'Débil. Mezcla letras, números o símbolos.' };
}

/** bcrypt solo usa los primeros 72 bytes; el backend rechaza más. */
export const PASSWORD_MAX_BYTES = 72;

export function passwordTooLong(password: string): boolean {
  return new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES;
}
