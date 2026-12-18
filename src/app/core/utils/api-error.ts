import { HttpErrorResponse } from '@angular/common/http';

/**
 * Mensaje legible de un error de la API. El backend (Nest) responde `message` como texto o,
 * en errores de validación, como lista: se toma el primero.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
    // En 5xx el mensaje puede traer detalle interno: no se muestra.
    if (error.status >= 500) return fallback;
    const message: unknown = error.error?.message;
    if (typeof message === 'string' && message) return message;
    if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
    if (error.status === 429) return 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';
  }
  return fallback;
}
