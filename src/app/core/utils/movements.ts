/**
 * Reglas puras de Gastos e Ingresos (§4): montos con puntos de miles, agrupación por fecha,
 * KPIs del mes y validación del formulario. Sin Angular: se comparte con la app móvil.
 */

export type MovementKind = 'expense' | 'income';

export interface MovementCategoryRef {
  _id: string;
  name: string;
  color?: string;
}

/** Lo que devuelve la API para un gasto o ingreso (la categoría viene poblada). */
export interface MovementRow {
  _id: string;
  amount: number;
  description: string;
  date: string;
  notes?: string;
  createdAt?: string;
  categoryId: MovementCategoryRef | string;
}

export const MAX_AMOUNT = 1_000_000_000_000;

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// ── Montos ────────────────────────────────────────────────────────────

/** "186400" → "186.400". */
export function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Lo que escribe la persona → texto con puntos de miles (solo dígitos, sin ceros a la izquierda). */
export function formatAmountInput(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, 13);
  return groupThousands(digits);
}

/** "186.400" → 186400. Vacío o inválido → 0. */
export function parseAmount(text: string): number {
  return parseInt(text.replace(/\D/g, ''), 10) || 0;
}

/** 186400 → "$ 186.400". */
export function formatMoney(n: number): string {
  return `$ ${groupThousands(Math.round(Math.abs(n)).toString())}`;
}

/** Gasto: "− $ 186.400"; ingreso: "+ $ 186.400". */
export function formatSigned(n: number, kind: MovementKind): string {
  return `${kind === 'income' ? '+' : '−'} ${formatMoney(n)}`;
}

// ── Fechas ────────────────────────────────────────────────────────────

/** "2026-10-16T00:00:00.000Z" → "2026-10-16" (el día se guarda a medianoche UTC). */
export function dateKey(iso: string): string {
  return iso.substring(0, 10);
}

export function todayKey(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${String(now.getDate()).padStart(2, '0')}`;
}

/** "2026-10-16" → "Viernes 16 de octubre". */
export function dateLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const day = DAYS[new Date(y, m - 1, d).getDay()];
  return `${day} ${d} de ${MONTHS[m - 1]}`;
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// ── Categoría ─────────────────────────────────────────────────────────

export function categoryRef(row: MovementRow): MovementCategoryRef {
  return typeof row.categoryId === 'object' && row.categoryId
    ? row.categoryId
    : { _id: String(row.categoryId), name: 'Sin categoría' };
}

// ── Lista, filtros y agrupación ───────────────────────────────────────

export function normalizeText(text: string): string {
  return text
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function filterMovements(rows: readonly MovementRow[], query: string, categoryId: string): MovementRow[] {
  const q = normalizeText(query);
  return rows.filter(
    r => (!q || normalizeText(r.description).includes(q)) && (!categoryId || categoryRef(r)._id === categoryId),
  );
}

export interface MovementGroup {
  key: string;
  label: string;
  total: number;
  rows: MovementRow[];
}

/** Más reciente primero; dentro del mismo día, el último creado arriba. */
export function groupByDate(rows: readonly MovementRow[]): MovementGroup[] {
  const sorted = rows.slice().sort((a, b) => {
    const byDate = dateKey(b.date).localeCompare(dateKey(a.date));
    return byDate || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
  });
  const groups: MovementGroup[] = [];
  for (const row of sorted) {
    const key = dateKey(row.date);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = { key, label: dateLabel(key), total: 0, rows: [] };
      groups.push(group);
    }
    group.total += row.amount;
    group.rows.push(row);
  }
  return groups;
}

export interface MovementKpis {
  total: number;
  count: number;
  /** Total ÷ días transcurridos del mes (todo el mes si ya terminó; 1 si aún no empieza). */
  averagePerDay: number;
  top: { name: string; amount: number; percent: number } | null;
}

export function movementKpis(rows: readonly MovementRow[], year: number, month: number, now = new Date()): MovementKpis {
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  const daysInMonth = new Date(year, month, 0).getDate();
  const current = now.getFullYear() === year && now.getMonth() + 1 === month;
  const future = year * 12 + month > now.getFullYear() * 12 + now.getMonth() + 1;
  const elapsed = current ? now.getDate() : future ? 1 : daysInMonth;

  const byCategory = new Map<string, { name: string; amount: number }>();
  for (const r of rows) {
    const c = categoryRef(r);
    const entry = byCategory.get(c._id) ?? { name: c.name, amount: 0 };
    entry.amount += r.amount;
    byCategory.set(c._id, entry);
  }
  const best = [...byCategory.values()].sort((a, b) => b.amount - a.amount)[0];
  return {
    total,
    count: rows.length,
    averagePerDay: total / elapsed,
    top: best ? { name: best.name, amount: best.amount, percent: total ? Math.round((best.amount / total) * 100) : 0 } : null,
  };
}

// ── Formulario ────────────────────────────────────────────────────────

export interface MovementFormValue {
  amount: string;
  description: string;
  date: string;
  categoryId: string;
  notes: string;
}

export interface MovementFormErrors {
  amount?: string;
  description?: string;
  date?: string;
  categoryId?: string;
}

export const MAX_DESCRIPTION = 120;
export const MAX_NOTES = 500;

export function validateMovement(form: MovementFormValue): MovementFormErrors {
  const errors: MovementFormErrors = {};
  const amount = parseAmount(form.amount);
  if (amount <= 0) errors.amount = 'Escribe un monto mayor a cero.';
  else if (amount >= MAX_AMOUNT) errors.amount = 'El monto es demasiado grande.';
  const description = form.description.trim();
  if (!description) errors.description = 'Escribe una descripción.';
  else if (description.length > MAX_DESCRIPTION) errors.description = `Máximo ${MAX_DESCRIPTION} caracteres.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) errors.date = 'Elige una fecha.';
  if (!form.categoryId) errors.categoryId = 'Elige una categoría.';
  return errors;
}

export function hasErrors(errors: MovementFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

// ── Resumen: últimos movimientos y año ────────────────────────────────

export interface RecentMovement {
  id: string;
  kind: MovementKind;
  name: string;
  category: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
}

/** Gastos e ingresos mezclados, lo más reciente primero. */
export function recentMovements(
  expenses: readonly MovementRow[],
  incomes: readonly MovementRow[],
  limit = 5,
): RecentMovement[] {
  const tag = (rows: readonly MovementRow[], kind: MovementKind) =>
    rows.map(r => ({ r, kind }));
  return [...tag(expenses, 'expense'), ...tag(incomes, 'income')]
    .sort((a, b) => {
      const byDate = dateKey(b.r.date).localeCompare(dateKey(a.r.date));
      return byDate || (b.r.createdAt ?? '').localeCompare(a.r.createdAt ?? '');
    })
    .slice(0, limit)
    .map(({ r, kind }) => ({
      id: r._id,
      kind,
      name: r.description,
      category: categoryRef(r).name,
      date: dateKey(r.date),
      amount: r.amount,
    }));
}

export interface YearBar {
  month: number;
  label: string;
  incomes: number;
  expenses: number;
  /** Altura de cada barra, 0–100, relativa al mayor valor del año. */
  incomesPct: number;
  expensesPct: number;
}

const SHORT_MONTHS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function yearBars(months: readonly { month: number; incomes: number; expenses: number }[]): YearBar[] {
  const max = Math.max(0, ...months.map(m => Math.max(m.incomes, m.expenses)));
  const pct = (n: number): number => (max > 0 ? Math.round((n / max) * 100) : 0);
  return months.map(m => ({
    month: m.month,
    label: SHORT_MONTHS[m.month - 1] ?? '',
    incomes: m.incomes,
    expenses: m.expenses,
    incomesPct: pct(m.incomes),
    expensesPct: pct(m.expenses),
  }));
}
