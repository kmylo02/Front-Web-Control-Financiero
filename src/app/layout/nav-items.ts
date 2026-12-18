import type { IconName } from '../shared/ui/icon.component';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

/**
 * Secciones del TopNav (Fase 11: la app es una agenda de pagos por sueldo).
 * Gastos, Ingresos y Presupuesto están ocultos a propósito, no borrados: sus pantallas y rutas
 * siguen en el código (ver HIDDEN_PATHS) para retomarlas cuando se acomode su enfoque.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/dashboard', label: 'Resumen', icon: 'dashboard' },
  { path: '/agenda', label: 'Agenda de pagos', icon: 'calendar' },
  { path: '/recurring', label: 'Recurrentes', icon: 'repeat' },
  { path: '/reports', label: 'Reportes', icon: 'bar-chart' },
  { path: '/categories', label: 'Categorías', icon: 'tag' },
];

/** Pantallas ocultas: sin entrada en el menú y su ruta redirige a la agenda. */
export const HIDDEN_PATHS: readonly string[] = ['/expenses', '/incomes', '/budgets'];

/** Barra inferior móvil (§2.2): Resumen, Agenda, "+" (agregar pago), Recurrentes y "Más". */
export const MOBILE_TABS: readonly NavItem[] = [
  { path: '/dashboard', label: 'Resumen', icon: 'dashboard' },
  { path: '/agenda', label: 'Agenda', icon: 'calendar' },
  { path: '/recurring', label: 'Recurrentes', icon: 'repeat' },
];

export const NOTIFICATIONS_PATH = '/notifications';

/** Secciones dentro de la hoja "Más". */
export const MOBILE_MORE: readonly NavItem[] = [
  { path: '/reports', label: 'Reportes', icon: 'bar-chart' },
  { path: '/categories', label: 'Categorías', icon: 'tag' },
  { path: NOTIFICATIONS_PATH, label: 'Notificaciones', icon: 'bell' },
];

/** Iniciales para el avatar: "Camilo Prieto" → "CP". */
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '').slice(0, 2);
  return letters.toUpperCase() || '·';
}
