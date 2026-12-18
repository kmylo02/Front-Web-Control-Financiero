import { ReportMonth, chartScale, compareWithPrevious, defaultMonth, monthsCsv, tableRows } from './reports';

const month = (m: number, inc: number, exp: number, over: Partial<ReportMonth> = {}): ReportMonth => ({
  month: m,
  incomes: inc,
  expenses: exp,
  movementExpenses: exp,
  agendaPaid: 0,
  balance: inc - exp,
  savingsRate: inc > 0 ? Math.round(((inc - exp) / inc) * 100) : null,
  ...over,
});
const year = (data: Record<number, [number, number]>): ReportMonth[] =>
  Array.from({ length: 12 }, (_, i) => (data[i + 1] ? month(i + 1, data[i + 1][0], data[i + 1][1]) : month(i + 1, 0, 0)));

describe('reports utils', () => {
  it('mes por defecto: el actual si tiene datos, si no el último con datos', () => {
    const ms = year({ 1: [100, 50], 2: [100, 60] });
    expect(defaultMonth(ms, 2)).toBe(2);
    expect(defaultMonth(ms, 10)).toBe(2);
    expect(defaultMonth(year({}), 10)).toBe(10);
    expect(defaultMonth(year({}), null)).toBe(1);
  });

  it('barras relativas al techo y meses sin datos', () => {
    const { bars, ticks } = chartScale(year({ 1: [8_000_000, 4_000_000], 2: [2_000_000, 8_000_000] }));
    expect(bars[0]).toEqual(jasmine.objectContaining({ has: true, incPct: 100, expPct: 50 }));
    expect(bars[2]).toEqual(jasmine.objectContaining({ has: false, incPct: 0 }));
    expect(bars[2].aria).toContain('sin datos');
    expect(ticks.length).toBe(5);
    expect(ticks[0]).toBe('8 M');
    expect(ticks[4]).toBe('0');
  });

  it('año sin datos no rompe el gráfico', () => {
    const { bars, ticks } = chartScale(year({}));
    expect(bars.every(b => !b.has && b.incPct === 0)).toBe(true);
    expect(ticks[4]).toBe('0');
  });

  it('comparación con el mes anterior', () => {
    const ms = year({ 1: [100, 100], 2: [100, 150], 3: [100, 50], 4: [100, 50] });
    expect(compareWithPrevious(ms, 2)).toEqual(jasmine.objectContaining({ tone: 'up', label: '↑ 50% más' }));
    expect(compareWithPrevious(ms, 3)).toEqual(jasmine.objectContaining({ tone: 'down', label: '↓ 67% menos' }));
    expect(compareWithPrevious(ms, 4).label).toBe('Igual');
    expect(compareWithPrevious(ms, 1)).toEqual(jasmine.objectContaining({ label: '—', previous: null }));
    expect(compareWithPrevious(ms, 5)).toEqual(jasmine.objectContaining({ tone: 'down', previous: 50 }));
    expect(compareWithPrevious(ms, 2, true).help).toContain('aún no termina');
  });

  it('la tabla solo muestra meses con datos y el CSV los lista', () => {
    const ms = year({ 1: [1000, 400], 3: [0, 100] });
    expect(tableRows(ms).map(m => m.month)).toEqual([1, 3]);
    const csv = monthsCsv(2026, ms).split('\r\n');
    expect(csv.length).toBe(3);
    expect(csv[0]).toContain('"Mes"');
    expect(csv[1]).toBe('"Enero 2026",1000,400,0,400,600,60');
    expect(csv[2].endsWith(',')).toBe(true); // sin ingresos: la tasa de ahorro va vacía
  });
});
