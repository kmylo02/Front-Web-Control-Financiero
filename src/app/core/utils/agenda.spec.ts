import {
  AgendaBill,
  agendaTotals,
  availability,
  billState,
  billDay,
  calendarCells,
  commitmentsByCategory,
  dayAria,
  daysUntil,
  groupAgenda,
  nextPayment,
  stateLabel,
  tabCounts,
} from './agenda';

const TODAY = { year: 2026, month: 10, day: 16 };

const bill = (id: string, dueDay: number, amount: number, over: Partial<AgendaBill> = {}): AgendaBill => ({
  _id: id,
  name: id,
  amount,
  dueDay,
  year: 2026,
  month: 10,
  status: 'pending',
  isRecurring: false,
  ...over,
});

describe('agenda utils', () => {
  it('calcula el estado y la etiqueta de cada pago', () => {
    expect(billState(bill('a', 1, 10), TODAY)).toBe('overdue');
    expect(billState(bill('a', 16, 10), TODAY)).toBe('upcoming');
    expect(billState(bill('a', 20, 10), TODAY)).toBe('upcoming');
    expect(billState(bill('a', 1, 10, { status: 'paid' }), TODAY)).toBe('paid');
    expect(stateLabel(bill('a', 15, 10), TODAY)).toBe('Vencido hace 1 día');
    expect(stateLabel(bill('a', 1, 10), TODAY)).toBe('Vencido hace 15 días');
    expect(stateLabel(bill('a', 16, 10), TODAY)).toBe('Vence hoy');
    expect(stateLabel(bill('a', 17, 10), TODAY)).toBe('En 1 día');
    expect(stateLabel(bill('a', 20, 10), TODAY)).toBe('En 4 días');
    expect(stateLabel(bill('a', 1, 10, { status: 'paid' }), TODAY)).toBe('Pagado');
  });

  it('meses pasados sin pagar están vencidos y los futuros son próximos', () => {
    expect(billState(bill('a', 28, 10, { month: 9 }), TODAY)).toBe('overdue');
    expect(billState(bill('a', 1, 10, { month: 11 }), TODAY)).toBe('upcoming');
    expect(daysUntil(bill('a', 1, 10, { month: 11 }), TODAY)).toBe(16);
    expect(daysUntil(bill('a', 1, 10, { year: 2027, month: 1 }), TODAY)).toBe(77);
  });

  it('un vencimiento del 31 en un mes corto cae el último día, no se desborda al mes siguiente', () => {
    // Hoy es 16/10/2026: el 31 de noviembre no existe, vence el 30 (45 días), no el 1 de diciembre.
    expect(daysUntil(bill('a', 31, 10, { month: 11 }), TODAY)).toBe(45);
    // Febrero de 2027 (28 días): el 31 es el 28.
    expect(daysUntil(bill('a', 31, 10, { year: 2027, month: 2 }), TODAY)).toBe(135);
  });

  it('totales, conteos y avance', () => {
    const bills = [bill('a', 1, 100, { status: 'paid' }), bill('b', 10, 100), bill('c', 20, 200)];
    expect(agendaTotals(bills, TODAY)).toEqual({
      total: 400, paid: 100, pending: 300, count: 3, paidCount: 1, pendingCount: 2, overdueCount: 1, percent: 25,
    });
    expect(agendaTotals([], TODAY).percent).toBe(0);
    expect(tabCounts(bills)).toEqual({ pending: 2, paid: 1, all: 3 });
  });

  it('agrupa en Vencidos / Próximos / Pagados y filtra por pestaña y día', () => {
    const bills = [
      bill('paga', 1, 50, { status: 'paid' }),
      bill('vence', 5, 100),
      bill('hoy', 16, 200),
      bill('luego', 25, 300),
    ];
    const all = groupAgenda(bills, TODAY, 'all');
    expect(all.map(g => g.title)).toEqual(['Vencidos', 'Próximos', 'Pagados']);
    expect(all[1].total).toBe(500);
    expect(groupAgenda(bills, TODAY, 'pending').map(g => g.title)).toEqual(['Vencidos', 'Próximos']);
    expect(groupAgenda(bills, TODAY, 'paid').map(g => g.title)).toEqual(['Pagados']);
    const ids = groupAgenda(bills, TODAY, 'all', 25).reduce<string[]>((all, g) => all.concat(g.bills.map(b => b._id)), []);
    expect(ids).toEqual(['luego']);
    expect(groupAgenda(bills, TODAY, 'all', 9)).toEqual([]);
  });

  it('el próximo pago es el pendiente más cercano que no venció', () => {
    const bills = [bill('vencido', 2, 1), bill('b', 25, 1), bill('hoy', 16, 1), bill('pagado', 17, 1, { status: 'paid' })];
    expect(nextPayment(bills, TODAY)?._id).toBe('hoy');
    expect(nextPayment([bill('x', 2, 1)], TODAY)).toBeNull();
    expect(nextPayment([], TODAY)).toBeNull();
  });

  it('calendario que empieza el lunes, con punto por estado', () => {
    // 1 de octubre de 2026 es jueves → 3 celdas vacías antes.
    const bills = [
      bill('a', 1, 1, { status: 'paid' }),
      bill('b', 5, 1),
      bill('c', 20, 1),
      bill('d', 20, 1, { status: 'paid' }),
    ];
    const cells = calendarCells(2026, 10, bills, TODAY);
    expect(cells.slice(0, 3).every(c => c.day === 0)).toBeTrue();
    expect(cells.length).toBe(3 + 31);
    const at = (d: number) => cells.find(c => c.day === d)!;
    expect(at(1).dot).toBe('paid');
    expect(at(5).dot).toBe('overdue');
    expect(at(20).dot).toBe('upcoming');
    expect(at(20).count).toBe(2);
    expect(at(2).dot).toBeNull();
    expect(at(16).isToday).toBeTrue();
    expect(dayAria(at(20), 10)).toBe('20 de octubre, 2 pagos');
    expect(dayAria(at(16), 10)).toBe('16 de octubre, hoy');
    // Un mes que empieza lunes no lleva relleno (junio de 2026).
    expect(calendarCells(2026, 6, [], TODAY).length).toBe(30);
  });

  it('un pago del día 31 en un mes corto cae en el último día del calendario', () => {
    const april = bill('a', 31, 100, { month: 4 });
    expect(billDay(april)).toBe(30);
    expect(billDay(bill('b', 15, 1))).toBe(15);
    const cells = calendarCells(2026, 4, [april], TODAY);
    const days = cells.filter(c => c.day > 0);
    const last = days[days.length - 1];
    expect(last.day).toBe(30);
    expect(last.count).toBe(1);
  });

  it('comprometido por categoría suma gastos y agenda, con barra relativa', () => {
    const food = { _id: 'f', name: 'Alimentación', color: '#f00' };
    const rent = { _id: 'r', name: 'Arriendo' };
    const rows = commitmentsByCategory(
      [{ category: food, total: 600 }, { category: null, total: 50 }],
      [bill('a', 1, 400, { categoryId: food }), bill('b', 2, 1850, { categoryId: rent }), bill('c', 3, 10)],
    );
    expect(rows.map(r => [r.name, r.amount])).toEqual([
      ['Arriendo', 1850],
      ['Alimentación', 1000],
      ['Sin categoría', 60],
    ]);
    expect(rows[0].share).toBe(100);
    expect(rows[1].share).toBe(54);
    expect(rows[2].color).toBe('#5B6B65');
    expect(commitmentsByCategory([], [])).toEqual([]);
    expect(commitmentsByCategory([{ category: food, total: 1 }, { category: rent, total: 2 }], [], 1).length).toBe(1);
  });

  it('disponible hoy y cómo quedarías si pagas todo lo pendiente', () => {
    expect(availability(1_200_000, 6_500_000, 2_500_000, 3_000_000)).toEqual({
      available: 5_200_000,
      afterPending: 2_200_000,
    });
    expect(availability(0, 0, 100, 0).available).toBe(-100);
  });
});

import { defaultBillDate, hasBillErrors, monthBounds, validateBill } from './agenda';

describe('formulario de pago', () => {
  const ok = { name: ' Arriendo ', amount: '1.850.000', date: '2026-10-05', categoryId: '', repeat: false, paid: false };

  it('valida nombre, monto y que la fecha sea del mes que se ve', () => {
    expect(hasBillErrors(validateBill(ok, 2026, 10))).toBeFalse();
    expect(validateBill({ ...ok, name: '  ' }, 2026, 10).name).toContain('nombre');
    expect(validateBill({ ...ok, name: 'x'.repeat(121) }, 2026, 10).name).toContain('120');
    expect(validateBill({ ...ok, amount: '' }, 2026, 10).amount).toContain('mayor a cero');
    expect(validateBill({ ...ok, amount: '0' }, 2026, 10).amount).toContain('mayor a cero');
    expect(validateBill({ ...ok, date: '2026-11-05' }, 2026, 10).date).toContain('octubre');
    expect(validateBill({ ...ok, date: '' }, 2026, 10).date).toBeDefined();
    expect(validateBill({ ...ok, date: '2026-10' }, 2026, 10).date).toBeDefined();
  });

  it('límites del mes y fecha sugerida', () => {
    expect(monthBounds(2026, 2)).toEqual({ min: '2026-02-01', max: '2026-02-28' });
    expect(monthBounds(2028, 2).max).toBe('2028-02-29');
    expect(defaultBillDate(2026, 10, { year: 2026, month: 10, day: 7 })).toBe('2026-10-07');
    expect(defaultBillDate(2026, 11, { year: 2026, month: 10, day: 7 })).toBe('2026-11-01');
  });
});
