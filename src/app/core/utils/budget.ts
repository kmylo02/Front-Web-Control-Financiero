/**
 * Reglas puras de Presupuesto (§5): barra de gastado y proyectado, estado de cada límite por
 * categoría y días que quedan del mes. Sin Angular: se comparte con la app móvil.
 */
import { formatMoney } from './movements';

export interface BudgetCategoryRef {
  _id: string;
  name: string;
  color?: string;
}

/** Una línea de `budget.categoryBreakdown` tal como la devuelve la API. */
export interface BudgetLine {
  categoryId: BudgetCategoryRef | string | null;
  limit: number;
  spent: number;
  pending: number;
}

export type LineKind = 'over' | 'will-exceed' | 'near' | 'ok';

export interface LineStatus {
  kind: LineKind;
  text: string;
}

export interface BudgetRow {
  id: string;
  name: string;
  limit: number;
  spent: number;
  pending: number;
  kind: LineKind;
  status: string;
  spentW: number;
  projW: number;
}

/** Porcentaje 0–100 para una barra: un límite en cero con gasto se muestra lleno. */
export function barPct(value: number, limit: number): number {
  if (limit <= 0) return value > 0 ? 100 : 0;
  return Math.min(100, Math.max(0, Math.round((value / limit) * 100)));
}

/** Estado en texto de un límite: excedido, se pasará con lo pendiente, cerca o con margen. */
export function lineStatus(limit: number, spent: number, pending: number): LineStatus {
  if (spent > limit) return { kind: 'over', text: `Excedido por ${formatMoney(spent - limit)}` };
  if (spent + pending > limit) {
    return { kind: 'will-exceed', text: `Se pasará por ${formatMoney(spent + pending - limit)} con lo pendiente` };
  }
  if (limit > 0 && spent / limit >= 0.85) {
    return { kind: 'near', text: `Cerca del límite · quedan ${formatMoney(limit - spent)}` };
  }
  const left = limit - spent - pending;
  return { kind: 'ok', text: `Quedan ${formatMoney(left)}${pending > 0 ? ' después de lo pendiente' : ''}` };
}

export function lineName(line: BudgetLine): string {
  const c = line.categoryId;
  return c && typeof c === 'object' ? c.name : 'Categoría eliminada';
}

export function lineId(line: BudgetLine): string {
  const c = line.categoryId;
  return c && typeof c === 'object' ? c._id : (c ?? '');
}

/** Filas listas para pintar; las excedidas van primero y el resto conserva su orden. */
export function budgetRows(lines: readonly BudgetLine[]): BudgetRow[] {
  const rows = lines.map(l => {
    const s = lineStatus(l.limit, l.spent, l.pending);
    return {
      id: lineId(l),
      name: lineName(l),
      limit: l.limit,
      spent: l.spent,
      pending: l.pending,
      kind: s.kind,
      status: s.text,
      spentW: barPct(l.spent, l.limit),
      projW: barPct(l.spent + l.pending, l.limit),
    };
  });
  return [...rows.filter(r => r.kind === 'over'), ...rows.filter(r => r.kind !== 'over')];
}

export interface BudgetHeadline {
  spentPct: number;
  projPct: number;
  /** "Te quedan" mientras alcance con lo pendiente; "Te pasarás por" si no. */
  leftLabel: string;
  left: number;
  over: boolean;
  barAria: string;
}

export function budgetHeadline(limit: number, spent: number, pending: number): BudgetHeadline {
  const diff = limit - spent - pending;
  const over = diff < 0;
  const spentPct = barPct(spent, limit);
  const projPct = barPct(spent + pending, limit);
  return {
    spentPct,
    projPct,
    leftLabel: over ? 'Te pasarás por' : 'Te quedan',
    left: Math.abs(diff),
    over,
    barAria: `Gastado ${spentPct}% del límite; con lo pendiente de la agenda, ${projPct}%.`,
  };
}

/** Días que quedan del mes (incluye hoy). Solo tiene sentido para el mes en curso. */
export function daysLeft(year: number, month: number, today: { year: number; month: number; day: number }): number | null {
  if (today.year !== year || today.month !== month) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return last - today.day + 1;
}

export function daysLeftText(left: number | null): string {
  if (left === null) return '';
  return left === 1 ? 'queda 1 día del mes' : `quedan ${left} días del mes`;
}

export function validateLimit(text: string): string {
  const n = parseInt(text.replace(/\D/g, ''), 10) || 0;
  if (n <= 0) return 'Escribe un monto mayor a cero.';
  if (n >= 1_000_000_000_000) return 'El monto es demasiado grande.';
  return '';
}
