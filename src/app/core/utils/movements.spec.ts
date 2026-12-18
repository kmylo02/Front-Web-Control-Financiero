import {
  MovementRow,
  categoryRef,
  dateLabel,
  filterMovements,
  formatAmountInput,
  formatMoney,
  formatSigned,
  groupByDate,
  hasErrors,
  movementKpis,
  parseAmount,
  shiftMonth,
  validateMovement,
} from './movements';

const row = (id: string, date: string, amount: number, cat = 'Alimentación', over: Partial<MovementRow> = {}): MovementRow => ({
  _id: id,
  amount,
  description: id,
  date: `${date}T00:00:00.000Z`,
  categoryId: { _id: cat, name: cat },
  ...over,
});

describe('movements utils', () => {
  it('formatea y lee montos con puntos de miles', () => {
    expect(formatAmountInput('186400')).toBe('186.400');
    expect(formatAmountInput('1.864.00')).toBe('186.400');
    expect(formatAmountInput('abc0012')).toBe('12');
    expect(formatAmountInput('')).toBe('');
    expect(parseAmount('1.234.567')).toBe(1234567);
    expect(parseAmount('')).toBe(0);
    expect(formatMoney(186400)).toBe('$ 186.400');
    expect(formatSigned(1300000, 'income')).toBe('+ $ 1.300.000');
    expect(formatSigned(32000, 'expense')).toBe('− $ 32.000');
  });

  it('limita el monto a 13 dígitos (menos de un billón)', () => {
    expect(parseAmount(formatAmountInput('1'.repeat(20)))).toBe(1111111111111);
  });

  it('etiqueta de fecha en español', () => {
    expect(dateLabel('2026-10-16')).toBe('Viernes 16 de octubre');
    expect(dateLabel('2026-01-01')).toBe('Jueves 1 de enero');
  });

  it('shiftMonth cruza años', () => {
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 10, 0)).toEqual({ year: 2026, month: 10 });
  });

  it('agrupa por día, lo más reciente primero, con totales', () => {
    const groups = groupByDate([
      row('a', '2026-10-12', 120000),
      row('b', '2026-10-16', 186400),
      row('c', '2026-10-12', 15000, 'Transporte', { createdAt: '2026-10-12T20:00:00Z' }),
      row('d', '2026-10-12', 1, 'Transporte', { createdAt: '2026-10-12T10:00:00Z' }),
    ]);
    expect(groups.map(g => g.key)).toEqual(['2026-10-16', '2026-10-12']);
    expect(groups[1].total).toBe(135001);
    expect(groups[1].rows.map(r => r._id)).toEqual(['c', 'd', 'a']);
  });

  it('filtra por texto (sin tildes) y por categoría', () => {
    const rows = [row('Almuerzo', '2026-10-14', 1, 'A'), row('Gasolina', '2026-10-12', 2, 'T')];
    expect(filterMovements(rows, 'almuerzo', '').map(r => r._id)).toEqual(['Almuerzo']);
    expect(filterMovements(rows, '', 'T').map(r => r._id)).toEqual(['Gasolina']);
    expect(filterMovements(rows, 'gas', 'A')).toEqual([]);
    expect(filterMovements(rows, '', '').length).toBe(2);
  });

  it('KPIs: total, promedio por día transcurrido y categoría principal', () => {
    const rows = [row('a', '2026-10-01', 300000, 'Alimentación'), row('b', '2026-10-02', 100000, 'Transporte')];
    const midMonth = new Date(2026, 9, 16);
    const k = movementKpis(rows, 2026, 10, midMonth);
    expect(k.total).toBe(400000);
    expect(k.count).toBe(2);
    expect(k.averagePerDay).toBe(25000); // 400000 / 16 días
    expect(k.top).toEqual({ name: 'Alimentación', amount: 300000, percent: 75 });
  });

  it('KPIs: mes pasado usa todos sus días; mes futuro no divide por cero; sin datos no hay categoría', () => {
    const rows = [row('a', '2026-09-10', 300000)];
    const now = new Date(2026, 9, 16);
    expect(movementKpis(rows, 2026, 9, now).averagePerDay).toBe(10000); // 30 días
    expect(movementKpis(rows, 2026, 12, now).averagePerDay).toBe(300000);
    const empty = movementKpis([], 2026, 10, now);
    expect(empty).toEqual({ total: 0, count: 0, averagePerDay: 0, top: null });
  });

  it('categoryRef tolera una categoría sin poblar', () => {
    expect(categoryRef({ ...row('a', '2026-10-01', 1), categoryId: 'abc' })).toEqual({ _id: 'abc', name: 'Sin categoría' });
  });

  it('valida el formulario', () => {
    const ok = { amount: '186.400', description: ' Mercado ', date: '2026-10-16', categoryId: 'x', notes: '' };
    expect(hasErrors(validateMovement(ok))).toBeFalse();
    expect(validateMovement({ ...ok, amount: '' }).amount).toContain('mayor a cero');
    expect(validateMovement({ ...ok, amount: '0' }).amount).toContain('mayor a cero');
    expect(validateMovement({ ...ok, description: '   ' }).description).toContain('descripción');
    expect(validateMovement({ ...ok, description: 'x'.repeat(121) }).description).toContain('120');
    expect(validateMovement({ ...ok, date: '' }).date).toBeDefined();
    expect(validateMovement({ ...ok, categoryId: '' }).categoryId).toBeDefined();
  });
});

import { recentMovements, yearBars } from './movements';

describe('resumen: movimientos recientes y año', () => {
  const r = (id: string, date: string, over: Partial<MovementRow> = {}): MovementRow => ({
    _id: id,
    amount: 1,
    description: id,
    date: `${date}T00:00:00.000Z`,
    categoryId: { _id: 'c', name: 'Cat' },
    ...over,
  });

  it('mezcla gastos e ingresos, lo más reciente primero y limitado', () => {
    const rows = recentMovements(
      [r('g1', '2026-10-10'), r('g2', '2026-10-16')],
      [r('i1', '2026-10-16', { createdAt: '2026-10-16T12:00:00Z' }), r('i2', '2026-10-01')],
      3,
    );
    expect(rows.map(x => x.id)).toEqual(['i1', 'g2', 'g1']);
    expect(rows[0]).toEqual({ id: 'i1', kind: 'income', name: 'i1', category: 'Cat', date: '2026-10-16', amount: 1 });
    expect(recentMovements([], [])).toEqual([]);
  });

  it('barras del año relativas al mayor valor', () => {
    const bars = yearBars([
      { month: 1, incomes: 1000, expenses: 500 },
      { month: 2, incomes: 0, expenses: 250 },
    ]);
    expect(bars[0]).toEqual({ month: 1, label: 'E', incomes: 1000, expenses: 500, incomesPct: 100, expensesPct: 50 });
    expect(bars[1].expensesPct).toBe(25);
    expect(yearBars([{ month: 3, incomes: 0, expenses: 0 }])[0].incomesPct).toBe(0);
    expect(yearBars([])).toEqual([]);
  });
});
