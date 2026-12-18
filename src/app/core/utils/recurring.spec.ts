import { RuleRow, dayText, hasRuleErrors, ruleCounts, ruleTotals, validateRule, visibleRules } from './recurring';

const rule = (name: string, over: Partial<RuleRow> = {}): RuleRow => ({
  _id: name,
  name,
  amount: 100,
  dayOfMonth: 1,
  type: 'expense',
  mode: 'auto',
  isActive: true,
  ...over,
});

describe('recurring utils', () => {
  it('suma solo las reglas activas y calcula lo que queda libre', () => {
    const t = ruleTotals([
      rule('Arriendo', { amount: 1000 }),
      rule('Gym', { amount: 200, isActive: false }),
      rule('Salario', { amount: 3000, type: 'income' }),
    ]);
    expect(t).toEqual({ fixedOut: 1000, fixedIn: 3000, net: 2000, outCount: 1, inCount: 1 });
  });

  it('cuenta por tipo', () => {
    expect(ruleCounts([rule('a'), rule('b', { type: 'income' }), rule('c')])).toEqual({ all: 3, income: 1, expense: 2 });
  });

  it('filtra por tipo y ordena por día, con las pausadas al final', () => {
    const list = [
      rule('Zeta', { dayOfMonth: 1 }),
      rule('Beta', { dayOfMonth: 15 }),
      rule('Alfa', { dayOfMonth: 1 }),
      rule('Pausada', { dayOfMonth: 1, isActive: false }),
      rule('Salario', { type: 'income', dayOfMonth: 2 }),
    ];
    expect(visibleRules(list, 'expense').map(r => r.name)).toEqual(['Alfa', 'Zeta', 'Beta', 'Pausada']);
    expect(visibleRules(list, 'income').map(r => r.name)).toEqual(['Salario']);
    expect(visibleRules(list, 'all').length).toBe(5);
  });

  it('valida el formulario', () => {
    expect(hasRuleErrors(validateRule({ name: 'Arriendo', amount: '1.850.000', day: '31', categoryId: 'c1' }))).toBe(false);
    const e = validateRule({ name: ' ', amount: '0', day: '32', categoryId: '' });
    expect(Object.keys(e).sort()).toEqual(['amount', 'categoryId', 'day', 'name']);
    expect(validateRule({ name: 'x', amount: '1', day: '0', categoryId: 'c' }).day).toBeTruthy();
    expect(validateRule({ name: 'x', amount: '1', day: '1.5', categoryId: 'c' }).day).toBeTruthy();
  });

  it('avisa del día 29 en adelante', () => {
    expect(dayText(5)).toBe('Día 5');
    expect(dayText(31)).toContain('último');
  });
});
