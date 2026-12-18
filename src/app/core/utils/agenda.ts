/**
 * Reglas puras de la Agenda y el Resumen (§4): estado calculado de cada pago, totales,
 * grupos Vencidos/Próximos/Pagados, calendario del mes y comprometido por categoría.
 * Sin Angular: se comparte con la app móvil.
 */
import { effectiveDueDay } from './periods';

export type BillState = 'overdue' | 'upcoming' | 'paid';
export type AgendaTab = 'pending' | 'paid' | 'all';

export interface AgendaCategory {
  _id: string;
  name: string;
  color?: string;
}

/** Un pago de la agenda tal como lo devuelve la API (la categoría viene poblada o ausente). */
export interface AgendaBill {
  _id: string;
  name: string;
  amount: number;
  dueDay: number;
  year: number;
  month: number;
  status: 'pending' | 'paid';
  isRecurring: boolean;
  notes?: string;
  categoryId?: AgendaCategory | string | null;
  /** Sueldo (1 o 2) fijado a mano; ausente = según el día de vencimiento. */
  periodOverride?: 1 | 2 | null;
}

/** Día de calendario (sin hora): "hoy" en la zona de la persona. */
export interface DayRef {
  year: number;
  month: number;
  day: number;
}

export function dayRef(now = new Date()): DayRef {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

const utc = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d);
const DAY_MS = 86_400_000;

/**
 * Días entre hoy y la fecha de pago (negativo = ya pasó). Un vencimiento del 31 cae el último
 * día de los meses cortos, igual que en el backend (`effectiveDay`): no se desborda al mes siguiente.
 */
/** Día del mes en que vence de verdad: un 31 en un mes corto cae el último día. */
export function billDay(bill: Pick<AgendaBill, 'year' | 'month' | 'dueDay'>): number {
  return effectiveDueDay(bill.dueDay, bill.year, bill.month);
}

export function daysUntil(bill: Pick<AgendaBill, 'year' | 'month' | 'dueDay'>, today: DayRef): number {
  const due = Math.min(bill.dueDay, new Date(Date.UTC(bill.year, bill.month, 0)).getUTCDate());
  return Math.round((utc(bill.year, bill.month, due) - utc(today.year, today.month, today.day)) / DAY_MS);
}

export function billState(bill: AgendaBill, today: DayRef): BillState {
  if (bill.status === 'paid') return 'paid';
  return daysUntil(bill, today) < 0 ? 'overdue' : 'upcoming';
}

const plural = (n: number): string => `${n} ${n === 1 ? 'día' : 'días'}`;

/** "Pagado", "Vencido hace 3 días", "Vence hoy", "En 2 días". */
export function stateLabel(bill: AgendaBill, today: DayRef): string {
  if (bill.status === 'paid') return 'Pagado';
  const diff = daysUntil(bill, today);
  if (diff < 0) return `Vencido hace ${plural(-diff)}`;
  return diff === 0 ? 'Vence hoy' : `En ${plural(diff)}`;
}

export function billCategory(bill: AgendaBill): AgendaCategory | null {
  return bill.categoryId && typeof bill.categoryId === 'object' ? bill.categoryId : null;
}

// ── Totales ───────────────────────────────────────────────────────────

export interface AgendaTotals {
  total: number;
  paid: number;
  pending: number;
  count: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  /** 0–100, entero. */
  percent: number;
}

export function agendaTotals(bills: readonly AgendaBill[], today: DayRef): AgendaTotals {
  let paid = 0;
  let pending = 0;
  let paidCount = 0;
  let overdueCount = 0;
  for (const b of bills) {
    if (b.status === 'paid') {
      paid += b.amount;
      paidCount++;
    } else {
      pending += b.amount;
      if (billState(b, today) === 'overdue') overdueCount++;
    }
  }
  const total = paid + pending;
  return {
    total,
    paid,
    pending,
    count: bills.length,
    paidCount,
    pendingCount: bills.length - paidCount,
    overdueCount,
    percent: total > 0 ? Math.round((paid / total) * 100) : 0,
  };
}

// ── Lista agrupada ────────────────────────────────────────────────────

export interface AgendaGroup {
  state: BillState;
  title: string;
  total: number;
  bills: AgendaBill[];
}

const GROUPS: { state: BillState; title: string }[] = [
  { state: 'overdue', title: 'Vencidos' },
  { state: 'upcoming', title: 'Próximos' },
  { state: 'paid', title: 'Pagados' },
];

export function matchesTab(bill: AgendaBill, tab: AgendaTab): boolean {
  return tab === 'all' || (tab === 'paid' ? bill.status === 'paid' : bill.status !== 'paid');
}

export function tabCounts(bills: readonly AgendaBill[]): Record<AgendaTab, number> {
  const paid = bills.filter(b => b.status === 'paid').length;
  return { pending: bills.length - paid, paid, all: bills.length };
}

/** Pestaña + día opcional → grupos con su total, por día de pago y luego por nombre. */
export function groupAgenda(
  bills: readonly AgendaBill[],
  today: DayRef,
  tab: AgendaTab,
  dayFilter: number | null = null,
): AgendaGroup[] {
  const visible = bills
    .filter(b => matchesTab(b, tab) && (dayFilter === null || billDay(b) === dayFilter))
    .sort((a, b) => billDay(a) - billDay(b) || a.name.localeCompare(b.name, 'es'));
  return GROUPS.map(g => {
    const rows = visible.filter(b => billState(b, today) === g.state);
    return { ...g, bills: rows, total: rows.reduce((s, b) => s + b.amount, 0) };
  }).filter(g => g.bills.length > 0);
}

/** El pago pendiente más cercano que aún no venció (incluye "vence hoy"). */
export function nextPayment(bills: readonly AgendaBill[], today: DayRef): AgendaBill | null {
  return (
    bills
      .filter(b => billState(b, today) === 'upcoming')
      .sort((a, b) => daysUntil(a, today) - daysUntil(b, today) || a.name.localeCompare(b.name, 'es'))[0] ?? null
  );
}

// ── Calendario ────────────────────────────────────────────────────────

export interface CalendarCell {
  /** 0 = celda vacía (relleno antes del día 1). */
  day: number;
  count: number;
  /** Punto del día: el estado más urgente de sus pagos. */
  dot: BillState | null;
  isToday: boolean;
}

/** Calendario del mes que empieza el lunes. Los días sin pagos no tienen punto. */
export function calendarCells(year: number, month: number, bills: readonly AgendaBill[], today: DayRef): CalendarCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0 = domingo
  const lead = (first + 6) % 7;
  const total = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: CalendarCell[] = Array.from({ length: lead }, () => ({ day: 0, count: 0, dot: null, isToday: false }));
  for (let day = 1; day <= total; day++) {
    const ofDay = bills.filter(b => billDay(b) === day);
    const states = ofDay.map(b => billState(b, today));
    const dot: BillState | null = states.includes('overdue')
      ? 'overdue'
      : states.includes('upcoming')
        ? 'upcoming'
        : states.length > 0
          ? 'paid'
          : null;
    cells.push({
      day,
      count: ofDay.length,
      dot,
      isToday: today.year === year && today.month === month && today.day === day,
    });
  }
  return cells;
}

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function monthWord(month: number): string {
  return MONTHS[month - 1];
}

/** "16 de octubre, 2 pagos, hoy" para lectores de pantalla. */
export function dayAria(cell: CalendarCell, month: number): string {
  const pagos = cell.count ? `, ${cell.count} ${cell.count === 1 ? 'pago' : 'pagos'}` : '';
  return `${cell.day} de ${monthWord(month)}${pagos}${cell.isToday ? ', hoy' : ''}`;
}

// ── Resumen ───────────────────────────────────────────────────────────

export interface Commitment {
  id: string;
  name: string;
  color: string;
  amount: number;
  /** Porcentaje del mayor, para el largo de la barra (0–100). */
  share: number;
}

const FALLBACK_COLOR = '#5B6B65';

/**
 * "Por categoría · Comprometido del mes": gastos del día a día + pagos de la agenda
 * (pagados o por pagar), agrupados por categoría. Mayores primero.
 */
export function commitmentsByCategory(
  expenseTotals: readonly { category?: AgendaCategory | null; total: number }[],
  bills: readonly AgendaBill[],
  limit = 6,
): Commitment[] {
  const byId = new Map<string, { name: string; color: string; amount: number }>();
  const add = (id: string, name: string, color: string | undefined, amount: number): void => {
    const entry = byId.get(id) ?? { name, color: color ?? FALLBACK_COLOR, amount: 0 };
    entry.amount += amount;
    byId.set(id, entry);
  };
  for (const e of expenseTotals) {
    add(e.category?._id ?? 'none', e.category?.name ?? 'Sin categoría', e.category?.color, e.total);
  }
  for (const b of bills) {
    const c = billCategory(b);
    add(c?._id ?? 'none', c?.name ?? 'Sin categoría', c?.color, b.amount);
  }
  const rows = [...byId].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.amount - a.amount).slice(0, limit);
  const max = rows[0]?.amount ?? 0;
  return rows.map(r => ({ ...r, share: max ? Math.round((r.amount / max) * 100) : 0 }));
}

export interface Availability {
  /** Saldo anterior + ingresos − gastos pagados. */
  available: number;
  /** Lo que quedaría si se paga todo lo pendiente de la agenda. */
  afterPending: number;
}

export function availability(previousBalance: number, incomes: number, expensesPaid: number, pendingBills: number): Availability {
  const available = previousBalance + incomes - expensesPaid;
  return { available, afterPending: available - pendingBills };
}

// ── Formulario de pago ────────────────────────────────────────────────

export interface BillFormValue {
  name: string;
  /** Texto con puntos de miles, como lo escribe la persona. */
  amount: string;
  /** YYYY-MM-DD, dentro del mes que se está viendo. */
  date: string;
  categoryId: string;
  repeat: boolean;
  paid: boolean;
}

export interface BillFormErrors {
  name?: string;
  amount?: string;
  date?: string;
}

export const MAX_BILL_NAME = 120;

export function validateBill(form: BillFormValue, year: number, month: number): BillFormErrors {
  const errors: BillFormErrors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Escribe un nombre.';
  else if (name.length > MAX_BILL_NAME) errors.name = `Máximo ${MAX_BILL_NAME} caracteres.`;
  const amount = parseInt(form.amount.replace(/\D/g, ''), 10) || 0;
  if (amount <= 0) errors.amount = 'Escribe un monto mayor a cero.';
  else if (amount >= 1_000_000_000_000) errors.amount = 'El monto es demasiado grande.';
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  if (!form.date.startsWith(prefix) || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
    errors.date = `Elige una fecha de ${monthWord(month)}.`;
  }
  return errors;
}

/** Primer y último día del mes, para `min` y `max` del campo de fecha. */
export function monthBounds(year: number, month: number): { min: string; max: string } {
  const mm = String(month).padStart(2, '0');
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { min: `${year}-${mm}-01`, max: `${year}-${mm}-${String(last).padStart(2, '0')}` };
}

/** Fecha sugerida para un pago nuevo: hoy si se ve el mes actual, si no el día 1. */
export function defaultBillDate(year: number, month: number, today: DayRef): string {
  const { min } = monthBounds(year, month);
  if (today.year !== year || today.month !== month) return min;
  return `${min.slice(0, 8)}${String(today.day).padStart(2, '0')}`;
}

export function hasBillErrors(errors: BillFormErrors): boolean {
  return Object.keys(errors).length > 0;
}
