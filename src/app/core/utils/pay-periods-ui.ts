/**
 * Textos y validación del formulario de cobro (Fase 11). Sin Angular: se comparte con la app móvil.
 * La lógica de periodos vive en periods.ts.
 */
import { formatAmountInput, formatMoney, parseAmount } from './movements';
import {
  PayConfig,
  PayFrequency,
  PeriodIndex,
  PeriodStatus,
  PeriodSummary,
  daysInMonth,
  periodCount,
} from './periods';

/** Tope de un monto, igual que el backend: un billón. */
export const MAX_SALARY = 1_000_000_000_000;

/** "Mensual · día 1" / "Quincenal · días 15 y 30". */
export function payConfigLabel(config: PayConfig): string {
  return periodCount(config) === 2
    ? `Quincenal · días ${config.payDays[0]} y ${config.payDays[1]}`
    : `Mensual · día ${config.payDays[0]}`;
}

/** "Sueldo 1 · llega el 15" (quincenal) o "Sueldo del mes · llega el 1" (mensual). */
export function periodTitle(index: PeriodIndex, payDay: number, config: PayConfig): string {
  const name = periodCount(config) === 2 ? `Sueldo ${index}` : 'Sueldo del mes';
  return `${name} · llega el ${payDay}`;
}

/** Qué pagos cubre el periodo, para el subtítulo de la tarjeta. */
export function periodRange(index: PeriodIndex, year: number, month: number, config: PayConfig): string {
  if (periodCount(config) === 1) return 'Todos los pagos del mes';
  const cut = Math.min(config.payDays[0], daysInMonth(year, month));
  return index === 1 ? `Pagos con vencimiento hasta el día ${cut}` : `Pagos con vencimiento desde el día ${cut + 1}`;
}

/** Texto de sobra/falta: no depende solo del color. */
export function balanceText(status: PeriodStatus, balance: number | null): string {
  if (status === 'none' || balance === null) return 'Registra tu sueldo';
  return status === 'surplus' ? `Te sobran ${formatMoney(balance)}` : `Te faltan ${formatMoney(balance)}`;
}

export function periodSummaryAria(summary: PeriodSummary, config: PayConfig): string {
  const base = `${periodTitle(summary.index, summary.payDay, config)}. Pagos: ${formatMoney(summary.total)}.`;
  return `${base} ${balanceText(summary.status, summary.balance)}.`;
}

/** Opciones del selector "Se paga con" del formulario de pago (solo quincenal). */
export function periodChoiceLabel(index: PeriodIndex, config: PayConfig): string {
  return `Sueldo ${index} (llega el ${config.payDays[index - 1]})`;
}

/** Sueldo de un periodo: el registrado del mes, o el que se precarga por defecto. */
export interface SalaryRow {
  periodIndex: PeriodIndex;
  amount: number;
  isDefault: boolean;
}

/**
 * Sueldo de cada periodo de la configuración: el del mes si se registró, si no el por defecto
 * (si lo hay). Un periodo sin ninguno de los dos no aparece.
 */
export function effectiveSalaries(
  saved: readonly { periodIndex: number; amount: number }[],
  defaults: readonly number[],
  config: PayConfig,
): SalaryRow[] {
  const rows: SalaryRow[] = [];
  const indexes: PeriodIndex[] = periodCount(config) === 2 ? [1, 2] : [1];
  for (const index of indexes) {
    const mine = saved.find(s => s.periodIndex === index);
    if (mine) {
      rows.push({ periodIndex: index, amount: mine.amount, isDefault: false });
      continue;
    }
    const fallback = defaults[index - 1];
    if (fallback) rows.push({ periodIndex: index, amount: fallback, isDefault: true });
  }
  return rows;
}

// ── Formulario de configuración de cobro ──────────────────────────────

export interface PayFormValue {
  frequency: PayFrequency;
  /** Día de cobro (texto del campo). En mensual solo se usa `day1`. */
  day1: string;
  day2: string;
  /** Sueldo por defecto, con puntos de miles como lo escribe la persona. Vacío = sin sueldo. */
  salary1: string;
  salary2: string;
}

export interface PayFormErrors {
  day1?: string;
  day2?: string;
  salary1?: string;
  salary2?: string;
}

const toDay = (text: string): number => (/^\d{1,2}$/.test(text.trim()) ? Number(text.trim()) : NaN);
const validDay = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= 31;

export function validatePayForm(form: PayFormValue): PayFormErrors {
  const errors: PayFormErrors = {};
  const biweekly = form.frequency === 'biweekly';
  const d1 = toDay(form.day1);
  const d2 = toDay(form.day2);

  if (!validDay(d1)) errors.day1 = 'Escribe un día entre 1 y 31.';
  if (biweekly) {
    if (!validDay(d2)) errors.day2 = 'Escribe un día entre 1 y 31.';
    else if (validDay(d1) && d2 <= d1) errors.day2 = 'El segundo cobro debe ser un día posterior al primero.';
  }

  const s1 = parseAmount(form.salary1);
  const s2 = parseAmount(form.salary2);
  if (s1 >= MAX_SALARY) errors.salary1 = 'El monto es demasiado grande.';
  if (biweekly) {
    if (s2 >= MAX_SALARY) errors.salary2 = 'El monto es demasiado grande.';
    // Un solo sueldo escrito no alcanza: o los dos, o ninguno.
    if (s1 > 0 && s2 === 0) errors.salary2 ??= 'Escribe también este sueldo o deja ambos vacíos.';
    if (s2 > 0 && s1 === 0) errors.salary1 ??= 'Escribe también este sueldo o deja ambos vacíos.';
  }
  return errors;
}

export function hasPayErrors(errors: PayFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Configuración lista para enviar. Solo se llama con el formulario ya validado. */
export function toPayConfig(form: PayFormValue): PayConfig {
  return form.frequency === 'biweekly'
    ? { frequency: 'biweekly', payDays: [toDay(form.day1), toDay(form.day2)] }
    : { frequency: 'monthly', payDays: [toDay(form.day1)] };
}

/** Sueldos por defecto para enviar: uno por periodo, o ninguno. */
export function toDefaultSalaries(form: PayFormValue): number[] {
  const s1 = parseAmount(form.salary1);
  if (form.frequency === 'biweekly') {
    const s2 = parseAmount(form.salary2);
    return s1 > 0 && s2 > 0 ? [s1, s2] : [];
  }
  return s1 > 0 ? [s1] : [];
}

/** Valores iniciales del formulario a partir de lo guardado. */
export function toPayForm(config: PayConfig, defaultSalaries: readonly number[]): PayFormValue {
  const group = (n: number | undefined): string => (n ? formatAmountInput(String(n)) : '');
  return {
    frequency: config.frequency,
    day1: String(config.payDays[0]),
    day2: config.payDays[1] !== undefined ? String(config.payDays[1]) : '',
    salary1: group(defaultSalaries[0]),
    salary2: group(defaultSalaries[1]),
  };
}

/** Validación del monto del sueldo de un periodo (diálogo "Sueldo del periodo"). */
export function validateSalary(text: string): string | undefined {
  const n = parseAmount(text);
  if (n <= 0) return 'Escribe un monto mayor a cero.';
  if (n >= MAX_SALARY) return 'El monto es demasiado grande.';
  return undefined;
}
