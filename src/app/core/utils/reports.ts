/**
 * Reglas puras de Reportes (§5, Fase 11): cuánto se pagó de la agenda mes a mes, detalle del mes
 * elegido, comparación con el mes anterior y exportación a CSV. Sin Angular: se comparte con la
 * app móvil. Los ingresos y gastos del día a día están ocultos, así que no entran aquí.
 */
import { formatMoney } from './movements';

/** Un mes tal como lo devuelve la API anual; aquí solo importa `agendaPaid`. */
export interface ReportMonth {
  month: number;
  agendaPaid: number;
}

export interface ReportYear {
  year: number;
  months: ReportMonth[];
}

export const MONTH_FULL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const;
export const MONTH_SHORT3 = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'] as const;
export const MONTH_INITIAL = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const;

export function hasActivity(m: ReportMonth): boolean {
  return m.agendaPaid > 0;
}

/** Último mes con pagos; si el año está vacío, el mes pedido (o enero). */
export function defaultMonth(months: readonly ReportMonth[], current: number | null): number {
  if (current !== null && months[current - 1] && hasActivity(months[current - 1])) return current;
  for (let i = months.length - 1; i >= 0; i--) if (hasActivity(months[i])) return months[i].month;
  return current ?? 1;
}

export interface ChartBar {
  month: number;
  short: string;
  initial: string;
  paidPct: number;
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
  const rawMax = Math.max(0, ...months.map(m => m.agendaPaid));
  // Techo "redondo" divisible en 4 marcas: 1, 2, 4 u 8 por una potencia de diez.
  let ceiling = 1;
  if (rawMax > 0) {
    const pow = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const step = [1, 2, 4, 8, 10].find(s => s * pow >= rawMax) ?? 10;
    ceiling = step * pow;
  }
  const bars = months.map(m => {
    const has = hasActivity(m);
    return {
      month: m.month,
      short: MONTH_SHORT3[m.month - 1],
      initial: MONTH_INITIAL[m.month - 1],
      paidPct: Math.min(100, Math.round((m.agendaPaid / ceiling) * 100)),
      has,
      aria: has ? `${MONTH_FULL[m.month - 1]}: pagado ${formatMoney(m.agendaPaid)}` : `${MONTH_FULL[m.month - 1]}: sin pagos`,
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

/** Lo pagado en el mes frente al anterior; `inProgress` avisa que el mes en curso aún no termina. */
export function compareWithPrevious(months: readonly ReportMonth[], sel: number, inProgress = false): Comparison {
  const cur = months[sel - 1];
  const prev = sel > 1 ? months[sel - 2] : undefined;
  if (!cur || !prev) return { label: '—', help: 'Enero no tiene un mes anterior con el que comparar.', tone: 'flat', previous: null };
  if (prev.agendaPaid <= 0) return { label: '—', help: 'El mes anterior no tuvo pagos.', tone: 'flat', previous: null };
  const diff = cur.agendaPaid - prev.agendaPaid;
  const pc = Math.round((Math.abs(diff) / prev.agendaPaid) * 100);
  const tail = inProgress ? ' Este mes aún no termina.' : '';
  if (diff > 0) {
    return { label: `↑ ${pc}% más`, help: `Pagaste ${formatMoney(diff)} más que el mes anterior.${tail}`, tone: 'up', previous: prev.agendaPaid };
  }
  if (diff < 0) {
    return { label: `↓ ${pc}% menos`, help: `Pagaste ${formatMoney(-diff)} menos que el mes anterior.${tail}`, tone: 'down', previous: prev.agendaPaid };
  }
  return { label: 'Igual', help: `Pagaste lo mismo que el mes anterior.${tail}`, tone: 'flat', previous: prev.agendaPaid };
}

/** Meses con pagos, en orden: son los que muestra la tabla de detalle. */
export function tableRows(months: readonly ReportMonth[]): ReportMonth[] {
  return months.filter(hasActivity);
}

export interface YearTotals {
  total: number;
  /** Promedio de los meses con pagos (0 si no hay). */
  average: number;
  activeMonths: number;
  /** Mes con más pagos, o null si no hay ninguno. */
  topMonth: number | null;
}

export function yearTotals(months: readonly ReportMonth[]): YearTotals {
  const active = tableRows(months);
  const total = active.reduce((s, m) => s + m.agendaPaid, 0);
  let top: ReportMonth | null = null;
  for (const m of active) if (!top || m.agendaPaid > top.agendaPaid) top = m;
  return {
    total,
    average: active.length > 0 ? Math.round(total / active.length) : 0,
    activeMonths: active.length,
    topMonth: top ? top.month : null,
  };
}

/** CSV del detalle mensual. Los textos van entre comillas para que Excel no los parta. */
export function monthsCsv(year: number, months: readonly ReportMonth[]): string {
  const lines = tableRows(months).map(m => [`"${MONTH_FULL[m.month - 1]} ${year}"`, m.agendaPaid].join(','));
  return [['"Mes"', '"Pagos de agenda"'].join(','), ...lines].join('\r\n');
}

export function isCurrentMonth(year: number, month: number, today: { year: number; month: number }): boolean {
  return year === today.year && month === today.month;
}
