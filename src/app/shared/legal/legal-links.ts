import { InjectionToken } from '@angular/core';

/**
 * ¿Los enlaces a términos y privacidad se abren en otra pestaña? En la web sí, para no perder
 * lo escrito en el formulario. En la app móvil no: una ventana nueva del WebView saldría al
 * navegador externo con la URL interna de la app, así que ahí se navega dentro de la app.
 */
export const LEGAL_LINKS_NEW_TAB = new InjectionToken<boolean>('LEGAL_LINKS_NEW_TAB', {
  providedIn: 'root',
  factory: () => true,
});
