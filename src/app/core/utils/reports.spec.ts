import { ReportMonth, chartScale, compareWithPrevious, defaultMonth, monthsCsv, tableRows, yearTotals } from './reports';

const year = (paid: Record<number, number>): ReportMonth[] =>
  Array.from({ length: 12 }, (_, i) => ({ month: i + 1, agendaPaid: paid[i + 1] ?? 0 }));

describe('reports utils', () => {
  it('mes por defecto: el actual si tiene pagos, si no el último con pagos', () => {
    const ms = year({ 1: 100, 2: 60 });
    expect(defaultMonth(ms, 2)).toBe(2);
    expect(defaultMonth(ms, 10)).toBe(2);
    expect(defaultMonth(year({}), 10)).toBe(10);
    expect(defaultMonth(year({}), null)).toBe(1);
  });

  it('barras relativas al techo y meses sin pagos', () => {
    const { bars, ticks } = chartScale(year({ 1: 8_000_000, 2: 4_000_000 }));
    expect(bars[0]).toEqual(jasmine.objectContaining({ has: true, paidPct: 100 }));
    expect(bars[1].paidPct).toBe(50);
    expect(bars[2]).toEqual(jasmine.objectContaining({ has: false, paidPct: 0 }));
    expect(bars[2].aria).toContain('sin pagos');
    expect(ticks.length).toBe(5);
    expect(ticks[0]).toBe('8 M');
    expect(ticks[4]).toBe('0');
  });

  it('año sin pagos no rompe el gráfico', () => {
    const { bars, ticks } = chartScale(year({}));
    expect(bars.every(b => !b.has && b.paidPct === 0)).toBe(true);
    expect(ticks[4]).toBe('0');
  });

  it('comparación con el mes anterior', () => {
    const ms = year({ 1: 100, 2: 150, 3: 50, 4: 50 });
    expect(compareWithPrevious(ms, 2)).toEqual(jasmine.objectContaining({ tone: 'up', label: '↑ 50% más' }));
    expect(compareWithPrevious(ms, 3)).toEqual(jasmine.objectContaining({ tone: 'down', label: '↓ 67% menos' }));
    expect(compareWithPrevious(ms, 4).label).toBe('Igual');
    expect(compareWithPrevious(ms, 1)).toEqual(jasmine.objectContaining({ label: '—', previous: null }));
    expect(compareWithPrevious(ms, 1).help).toContain('Enero');
    expect(compareWithPrevious(year({ 2: 10 }), 2).help).toContain('no tuvo pagos');
    expect(compareWithPrevious(year({ 3: 10 }), 3).help).toContain('no tuvo pagos');
    expect(compareWithPrevious(ms, 5)).toEqual(jasmine.objectContaining({ tone: 'down', previous: 50 }));
    expect(compareWithPrevious(ms, 2, true).help).toContain('aún no termina');
  });

  it('totales del año: suma, promedio de meses con pagos y mes más alto', () => {
    expect(yearTotals(year({}))).toEqual({ total: 0, average: 0, activeMonths: 0, topMonth: null });
    expect(yearTotals(year({ 1: 100, 3: 300 }))).toEqual({ total: 400, average: 200, activeMonths: 2, topMonth: 3 });
  });

  it('la tabla solo muestra meses con pagos y el CSV los lista', () => {
    const ms = year({ 1: 400, 3: 100 });
    expect(tableRows(ms).map(m => m.month)).toEqual([1, 3]);
    const csv = monthsCsv(2026, ms).split('\r\n');
    expect(csv.length).toBe(3);
    expect(csv[0]).toBe('"Mes","Pagos de agenda"');
    expect(csv[1]).toBe('"Enero 2026",400');
  });
});
