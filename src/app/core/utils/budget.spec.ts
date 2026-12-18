import { barPct, budgetHeadline, budgetRows, daysLeft, daysLeftText, lineStatus, validateLimit } from './budget';

describe('budget utils', () => {
  it('estado de cada límite', () => {
    expect(lineStatus(100, 150, 0).kind).toBe('over');
    expect(lineStatus(100, 150, 0).text).toContain('Excedido por');
    expect(lineStatus(100, 40, 80).kind).toBe('will-exceed');
    expect(lineStatus(100, 90, 0).kind).toBe('near');
    const ok = lineStatus(100, 20, 30);
    expect(ok.kind).toBe('ok');
    expect(ok.text).toContain('después de lo pendiente');
    expect(lineStatus(100, 20, 0).text).not.toContain('pendiente');
  });

  it('barras acotadas a 0–100 y límite en cero', () => {
    expect(barPct(150, 100)).toBe(100);
    expect(barPct(-5, 100)).toBe(0);
    expect(barPct(0, 0)).toBe(0);
    expect(barPct(10, 0)).toBe(100);
  });

  it('las excedidas van primero y el resto conserva el orden', () => {
    const rows = budgetRows([
      { categoryId: { _id: 'a', name: 'A' }, limit: 100, spent: 10, pending: 0 },
      { categoryId: { _id: 'b', name: 'B' }, limit: 100, spent: 200, pending: 0 },
      { categoryId: null, limit: 100, spent: 50, pending: 0 },
    ]);
    expect(rows.map(r => r.name)).toEqual(['B', 'A', 'Categoría eliminada']);
  });

  it('encabezado: te quedan o te pasarás', () => {
    const a = budgetHeadline(1000, 300, 200);
    expect(a).toEqual(jasmine.objectContaining({ leftLabel: 'Te quedan', left: 500, over: false, spentPct: 30, projPct: 50 }));
    const b = budgetHeadline(1000, 800, 500);
    expect(b).toEqual(jasmine.objectContaining({ leftLabel: 'Te pasarás por', left: 300, over: true, projPct: 100 }));
  });

  it('días que quedan del mes', () => {
    expect(daysLeft(2026, 10, { year: 2026, month: 10, day: 17 })).toBe(15);
    expect(daysLeft(2026, 10, { year: 2026, month: 11, day: 1 })).toBeNull();
    expect(daysLeftText(1)).toBe('queda 1 día del mes');
    expect(daysLeftText(15)).toBe('quedan 15 días del mes');
    expect(daysLeftText(null)).toBe('');
  });

  it('valida el límite', () => {
    expect(validateLimit('')).toBeTruthy();
    expect(validateLimit('0')).toBeTruthy();
    expect(validateLimit('8.500.000')).toBe('');
  });
});
