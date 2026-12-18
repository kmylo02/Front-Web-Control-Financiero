/** Utilidades puras de Notificaciones (§3 y §5.6). Compartidas entre la web y la app móvil. */

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPrefs {
  due: boolean;
  overdue: boolean;
  budget: boolean;
  recurring: boolean;
  email: boolean;
  dueDaysBefore: number;
}

export type NotifGroupKey = 'today' | 'week' | 'before';

export interface NotifGroup {
  key: NotifGroupKey;
  label: string;
  items: AppNotification[];
}

const DAY_MS = 86_400_000;
const GROUP_LABELS: Record<NotifGroupKey, string> = {
  today: 'Hoy',
  week: 'Esta semana',
  before: 'Antes',
};

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Hoy, los 6 días anteriores ("Esta semana") y el resto. Conserva el orden recibido y omite grupos vacíos. */
export function groupNotifications(list: readonly AppNotification[], now: Date = new Date()): NotifGroup[] {
  const today = startOfDay(now);
  const groups: Record<NotifGroupKey, AppNotification[]> = { today: [], week: [], before: [] };
  for (const n of list) {
    const day = startOfDay(new Date(n.createdAt));
    const key: NotifGroupKey = day >= today ? 'today' : day >= today - 6 * DAY_MS ? 'week' : 'before';
    groups[key].push(n);
  }
  return (['today', 'week', 'before'] as const)
    .filter(key => groups[key].length > 0)
    .map(key => ({ key, label: GROUP_LABELS[key], items: groups[key] }));
}

export type NotifTone = 'info' | 'warn' | 'danger' | 'ok';

interface TypeInfo {
  icon: 'calendar' | 'alert-triangle' | 'target' | 'repeat' | 'fingerprint' | 'bell';
  tone: NotifTone;
}

const TYPES: Record<string, TypeInfo> = {
  payment_due: { icon: 'calendar', tone: 'info' },
  payment_overdue: { icon: 'alert-triangle', tone: 'danger' },
  budget_warning: { icon: 'target', tone: 'warn' },
  budget_exceeded: { icon: 'target', tone: 'danger' },
  recurring_generated: { icon: 'repeat', tone: 'ok' },
  recurring_pending: { icon: 'repeat', tone: 'warn' },
  new_device: { icon: 'fingerprint', tone: 'warn' },
};

export function notifInfo(type: string): TypeInfo {
  return TYPES[type] ?? { icon: 'bell', tone: 'info' };
}

/** Tipo en palabras, para lectores de pantalla (el ícono solo no basta). */
export function notifTypeLabel(type: string): string {
  switch (type) {
    case 'payment_due':
      return 'Pago próximo';
    case 'payment_overdue':
      return 'Pago vencido';
    case 'budget_warning':
      return 'Presupuesto cerca del límite';
    case 'budget_exceeded':
      return 'Presupuesto excedido';
    case 'recurring_generated':
    case 'recurring_pending':
      return 'Recurrentes';
    case 'new_device':
      return 'Seguridad';
    default:
      return 'Aviso';
  }
}

export interface NotifAction {
  label: string;
  /** Ruta dentro de la app para quien la abre (web o móvil). */
  path: string;
}

const ACTIONS: Record<string, { label: string; web: string; mobile: string }> = {
  '/agenda': { label: 'Ir a la agenda', web: '/agenda', mobile: '/tabs/agenda' },
  // Presupuesto está oculto (Fase 11): un aviso viejo de presupuesto lleva a la agenda.
  '/budgets': { label: 'Ir a la agenda', web: '/agenda', mobile: '/tabs/agenda' },
  '/recurring': { label: 'Ver recurrentes', web: '/recurring', mobile: '/tabs/recurrentes' },
};

/** Acción de una notificación según su enlace; null si no tiene o no se conoce. */
export function notifAction(link: string | null, target: 'web' | 'mobile'): NotifAction | null {
  const known = link ? ACTIONS[link] : undefined;
  return known ? { label: known.label, path: known[target] } : null;
}

/** "7:00 a. m." hoy; "12 oct, 7:00 a. m." otro día. */
export function notifTime(createdAt: string, now: Date = new Date()): string {
  const date = new Date(createdAt);
  const time = date.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  if (startOfDay(date) === startOfDay(now)) return time;
  const day = date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');
  return `${day}, ${time}`;
}

export function unreadText(count: number): string {
  if (count === 0) return 'Estás al día';
  return count === 1 ? '1 sin leer' : `${count} sin leer`;
}

export const DUE_DAYS_OPTIONS = [1, 3, 5] as const;

export function dueDaysLabel(days: number): string {
  return days === 1 ? '1 día antes' : `${days} días antes`;
}

export type PrefToggleKey = 'due' | 'overdue' | 'budget' | 'recurring' | 'email';

/** Presupuesto no aparece: su pantalla está oculta (Fase 11). La preferencia sigue guardándose. */
export const PREF_ROWS: readonly { key: PrefToggleKey; label: string; hint: string }[] = [
  { key: 'due', label: 'Pagos próximos', hint: 'Te avisamos antes de que venza un pago de la agenda.' },
  { key: 'overdue', label: 'Pagos vencidos', hint: 'Un aviso por cada pago que pasó su fecha sin pagarse.' },
  { key: 'recurring', label: 'Recurrentes generados', hint: 'Cuando una regla agrega pagos o te pide confirmar uno.' },
  { key: 'email', label: 'Copia por correo', hint: 'Recibes también cada aviso nuevo en tu correo.' },
];

/** Lista sin la notificación marcada como leída, o con ella leída (para actualizar la pantalla sin recargar). */
export function withRead(list: readonly AppNotification[], id: string, readAt: string): AppNotification[] {
  return list.map(n => (n._id === id && !n.read ? { ...n, read: true, readAt } : n));
}
