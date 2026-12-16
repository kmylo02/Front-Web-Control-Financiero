import type { IconName } from '../shared/ui/icon.component';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

/** Las 8 secciones del TopNav, en el orden del diseño (§2.1). */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/dashboard', label: 'Resumen', icon: 'dashboard' },
  { path: '/agenda', label: 'Agenda de pagos', icon: 'calendar' },
  { path: '/expenses', label: 'Gastos', icon: 'arrow-up-right' },
  { path: '/incomes', label: 'Ingresos', icon: 'arrow-down-left' },
  { path: '/recurring', label: 'Recurrentes', icon: 'repeat' },
  { path: '/budgets', label: 'Presupuesto', icon: 'target' },
  { path: '/reports', label: 'Reportes', icon: 'bar-chart' },
  { path: '/categories', label: 'Categorías', icon: 'tag' },
];

/** Barra inferior móvil (§2.2): Resumen, Gastos, "+", Agenda y "Más". */
export const MOBILE_TABS: readonly NavItem[] = [
  { path: '/dashboard', label: 'Resumen', icon: 'dashboard' },
  { path: '/expenses', label: 'Gastos', icon: 'arrow-up-right' },
  { path: '/agenda', label: 'Agenda', icon: 'calendar' },
];

export const NOTIFICATIONS_PATH = '/notifications';

/** Secciones dentro de la hoja "Más". */
export const MOBILE_MORE: readonly NavItem[] = [
  { path: '/incomes', label: 'Ingresos', icon: 'arrow-down-left' },
  { path: '/recurring', label: 'Recurrentes', icon: 'repeat' },
  { path: '/budgets', label: 'Presupuesto', icon: 'target' },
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
