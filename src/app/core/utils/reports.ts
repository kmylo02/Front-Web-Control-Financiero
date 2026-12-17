/**
 * Reglas puras de Reportes (§5): gráfico mes a mes, detalle del mes elegido, comparación con
 * el mes anterior y exportación a CSV. Sin Angular: se comparte con la app móvil.
 */
import { formatMoney } from './movements';

export interface ReportMonth {
  month: number;
  incomes: number;
  expenses: number;
  movementExpenses: number;
  agendaPaid: number;
  balance: number;
  savingsRate: number | null;
}

export interface ReportYear {
  year: number;
  months: ReportMonth[];
  totalIncomes: number;
  totalExpenses: number;
  balance: number;
  savingsRate: number | null;
  activeMonths: number;
  averageMonthlyExpense: number;
}

export const MONTH_FULL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const;
export const MONTH_SHORT3 = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'] as const;
export const MONTH_INITIAL = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const;

export function hasActivity(m: ReportMonth): boolean {
  return m.incomes > 0 || m.expenses > 0;
}

/** Último mes con datos; si el año está vacío, el mes pedido (o enero). */
export function defaultMonth(months: readonly ReportMonth[], current: number | null): number {
  if (current !== null && months[current - 1] && hasActivity(months[current - 1])) return current;
  for (let i = months.length - 1; i >= 0; i--) if (hasActivity(months[i])) return months[i].month;
  return current ?? 1;
}

export interface ChartBar {
  month: number;
  short: string;
  initial: string;
  incPct: number;
  expPct: number;
  has: boolean;
  aria: string;
}

export interface ChartScale {
  bars: ChartBar[];
  /** Marcas del eje, de arriba abajo, con su texto ("8 M", "0"). */
  ticks: string[];
}

function tickLabel(n: number): string {
  if (n === 0) return '0';
  if (n >= 1_000_000) return `${Math.round((n / 1_000_000) * 100) / 100} M`.replace('.', ',');
  if (n >= 1_000) return `${Math.round(n / 1_000)} mil`;
  return String(n);
}

/** Barras con altura relativa al mayor valor y un eje con 4 marcas "redondas". */
export function chartScale(months: readonly ReportMonth[]): ChartScale {
  const rawMax = Math.max(0, ...months.map(m => Math.max(m.incomes, m.expenses)));
  // Techo "redondo" divisible en 4 marcas: 1, 2, 4 u 8 por una potencia de diez.
  let ceiling = 1;
  if (rawMax > 0) {
    const pow = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const step = [1, 2, 4, 8, 10].find(s => s * pow >= rawMax) ?? 10;
    ceiling = step * pow;
  }
  const pct = (n: number): number => Math.min(100, Math.round((n / ceiling) * 100));
  const bars = months.map(m => {
    const has = hasActivity(m);
    return {
      month: m.month,
      short: MONTH_SHORT3[m.month - 1],
      initial: MONTH_INITIAL[m.month - 1],
      incPct: pct(m.incomes),
      expPct: pct(m.expenses),
      has,
      aria: has
        ? `${MONTH_FULL[m.month - 1]}: ingresos ${formatMoney(m.incomes)}, gastos ${formatMoney(m.expenses)}`
        : `${MONTH_FULL[m.month - 1]}: sin datos`,
    };
  });
  const ticks = rawMax > 0 ? [1, 0.75, 0.5, 0.25, 0].map(f => tickLabel(ceiling * f)) : ['', '', '', '', '0'];
  return { bars, ticks };
}

export interface Comparison {
  label: string;
  help: string;
  tone: 'up' | 'down' | 'flat';
  previous: number | null;
}

/** Gastos del mes frente al anterior; `inProgress` avisa que el mes en curso aún no termina. */
export function compareWithPrevious(months: readonly ReportMonth[], sel: number, inProgress = false): Comparison {
  const cur = months[sel - 1];
  const prev = sel > 1 ? months[sel - 2] : undefined;
  if (!cur || !prev || !hasActivity(prev) || prev.expenses <= 0) {
    return { label: '—', help: 'Primer mes con datos.', tone: 'flat', previous: null };
  }
  const diff = cur.expenses - prev.expenses;
  const pc = Math.round((Math.abs(diff) / prev.expenses) * 100);
  const tail = inProgress ? ' Este mes aún no termina.' : '';
  if (diff > 0) {
    return { label: `↑ ${pc}% más`, help: `Gastaste ${formatMoney(diff)} más que el mes anterior.${tail}`, tone: 'up', previous: prev.expenses };
  }
  if (diff < 0) {
    return { label: `↓ ${pc}% menos`, help: `Gastaste ${formatMoney(-diff)} menos que el mes anterior.${tail}`, tone: 'down', previous: prev.expenses };
  }
  return { label: 'Igual', help: `Gastaste lo mismo que el mes anterior.${tail}`, tone: 'flat', previous: prev.expenses };
}

export function rateText(rate: number | null): string {
  return rate === null ? '—' : `${rate}%`;
}

export function signedMoney(n: number): string {
  return (n > 0 ? '+ ' : '') + formatMoney(n);
}

/** Meses con datos, en orden: son los que muestra la tabla de detalle. */
export function tableRows(months: readonly ReportMonth[]): ReportMonth[] {
  return months.filter(hasActivity);
}

/** CSV del detalle mensual. Los textos van entre comillas para que Excel no los parta. */
export function monthsCsv(year: number, months: readonly ReportMonth[]): string {
  const head = ['Mes', 'Ingresos', 'Gastos del día a día', 'Pagos de agenda', 'Gastos totales', 'Balance', 'Ahorro %'];
  const lines = tableRows(months).map(m =>
    [
      `"${MONTH_FULL[m.month - 1]} ${year}"`,
      m.incomes,
      m.movementExpenses,
      m.agendaPaid,
      m.expenses,
      m.balance,
      m.savingsRate === null ? '' : m.savingsRate,
    ].join(','),
  );
  return [head.map(h => `"${h}"`).join(','), ...lines].join('\r\n');
}

export function isCurrentMonth(year: number, month: number, today: { year: number; month: number }): boolean {
  return year === today.year && month === today.month;
}
