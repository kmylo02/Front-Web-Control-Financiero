/**
 * Reglas puras de Recurrentes (§5.4): totales fijos, filtros, textos y validación del formulario.
 * Sin Angular: se comparte con la app móvil.
 */
import { MAX_AMOUNT } from './movements';

export type RuleType = 'expense' | 'income';
export type RuleMode = 'auto' | 'manual' | 'template';
export type RuleTab = 'all' | 'expense' | 'income';

export interface RuleCategory {
  _id: string;
  name: string;
  color?: string;
}

/** Una regla tal como la devuelve la API (la categoría viene poblada o como id). */
export interface RuleRow {
  _id: string;
  name: string;
  amount: number;
  dayOfMonth: number;
  type: RuleType;
  mode: RuleMode;
  isActive: boolean;
  notes?: string;
  categoryId?: RuleCategory | string | null;
}

export const MAX_RULE_NAME = 120;

export const RULE_TYPE_LABEL: Record<RuleType, string> = { expense: 'Gasto', income: 'Ingreso' };

export const RULE_MODES: readonly { value: RuleMode; label: string; help: string }[] = [
  { value: 'auto', label: 'Automático', help: 'Se agrega solo a la agenda el día indicado.' },
  { value: 'manual', label: 'Manual', help: 'Te avisamos y tú lo confirmas cada mes.' },
  { value: 'template', label: 'Plantilla', help: 'Se agrega con el monto de la regla y te avisamos para ajustarlo.' },
];

export function modeLabel(mode: RuleMode): string {
  return RULE_MODES.find(m => m.value === mode)?.label ?? mode;
}

export function ruleCategory(rule: RuleRow): RuleCategory | null {
  const c = rule.categoryId;
  return c && typeof c === 'object' ? c : null;
}

export function ruleCategoryId(rule: RuleRow): string {
  const c = rule.categoryId;
  if (!c) return '';
  return typeof c === 'object' ? c._id : c;
}

export interface RuleTotals {
  fixedOut: number;
  fixedIn: number;
  net: number;
  outCount: number;
  inCount: number;
}

/** Solo cuentan las reglas activas: una pausada no suma a lo fijo del mes. */
export function ruleTotals(rules: readonly RuleRow[]): RuleTotals {
  const t: RuleTotals = { fixedOut: 0, fixedIn: 0, net: 0, outCount: 0, inCount: 0 };
  for (const r of rules) {
    if (!r.isActive) continue;
    if (r.type === 'income') {
      t.fixedIn += r.amount;
      t.inCount++;
    } else {
      t.fixedOut += r.amount;
      t.outCount++;
    }
  }
  t.net = t.fixedIn - t.fixedOut;
  return t;
}

export function ruleCounts(rules: readonly RuleRow[]): Record<RuleTab, number> {
  const income = rules.filter(r => r.type === 'income').length;
  return { all: rules.length, income, expense: rules.length - income };
}

/** Por tipo y ordenadas por día del mes y nombre; las pausadas al final. */
export function visibleRules(rules: readonly RuleRow[], tab: RuleTab): RuleRow[] {
  return rules
    .filter(r => tab === 'all' || r.type === tab)
    .sort(
      (a, b) =>
        Number(b.isActive) - Number(a.isActive) ||
        a.dayOfMonth - b.dayOfMonth ||
        a.name.localeCompare(b.name, 'es'),
    );
}

export interface RuleFormValue {
  name: string;
  amount: string;
  day: string;
  categoryId: string;
}
export interface RuleFormErrors {
  name?: string;
  amount?: string;
  day?: string;
  categoryId?: string;
}

export function validateRule(form: RuleFormValue): RuleFormErrors {
  const errors: RuleFormErrors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Escribe un nombre.';
  else if (name.length > MAX_RULE_NAME) errors.name = `Máximo ${MAX_RULE_NAME} caracteres.`;
  const amount = parseInt(form.amount.replace(/\D/g, ''), 10) || 0;
  if (amount <= 0) errors.amount = 'Escribe un monto mayor a cero.';
  else if (amount >= MAX_AMOUNT) errors.amount = 'El monto es demasiado grande.';
  const day = Number(form.day);
  if (!/^\d{1,2}$/.test(form.day.trim()) || day < 1 || day > 31) errors.day = 'Escribe un día entre 1 y 31.';
  if (!form.categoryId) errors.categoryId = 'Elige una categoría.';
  return errors;
}

export function hasRuleErrors(errors: RuleFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** "Día 5"; el 31 avisa que en meses cortos cae el último día. */
export function dayText(day: number): string {
  return day >= 29 ? `Día ${day} (o el último del mes)` : `Día ${day}`;
}
