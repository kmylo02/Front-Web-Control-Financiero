import {
  PayFormValue,
  balanceText,
  effectiveSalaries,
  hasPayErrors,
  payConfigLabel,
  periodChoiceLabel,
  periodRange,
  periodTitle,
  toDefaultSalaries,
  toPayConfig,
  toPayForm,
  validatePayForm,
  validateSalary,
} from './pay-periods-ui';
import { PayConfig } from './periods';

const monthly: PayConfig = { frequency: 'monthly', payDays: [5] };
const biweekly: PayConfig = { frequency: 'biweekly', payDays: [15, 30] };

const form = (over: Partial<PayFormValue> = {}): PayFormValue => ({
  frequency: 'biweekly',
  day1: '15',
  day2: '30',
  salary1: '',
  salary2: '',
  ...over,
});

describe('textos de periodos', () => {
  it('describe la configuración', () => {
    expect(payConfigLabel(monthly)).toBe('Mensual · día 5');
    expect(payConfigLabel(biweekly)).toBe('Quincenal · días 15 y 30');
  });

  it('titula cada periodo según la frecuencia', () => {
    expect(periodTitle(1, 15, biweekly)).toBe('Sueldo 1 · llega el 15');
    expect(periodTitle(2, 28, biweekly)).toBe('Sueldo 2 · llega el 28');
    expect(periodTitle(1, 5, monthly)).toBe('Sueldo del mes · llega el 5');
  });

  it('explica qué pagos cubre cada periodo (y ajusta a meses cortos)', () => {
    expect(periodRange(1, 2026, 10, monthly)).toBe('Todos los pagos del mes');
    expect(periodRange(1, 2026, 10, biweekly)).toBe('Pagos con vencimiento hasta el día 15');
    expect(periodRange(2, 2026, 10, biweekly)).toBe('Pagos con vencimiento desde el día 16');
    const late: PayConfig = { frequency: 'biweekly', payDays: [30, 31] };
    expect(periodRange(1, 2026, 2, late)).toBe('Pagos con vencimiento hasta el día 28');
  });

  it('sobra y falta con texto, no solo color', () => {
    expect(balanceText('none', null)).toBe('Registra tu sueldo');
    expect(balanceText('surplus', 500000)).toBe('Te sobran $ 500.000');
    expect(balanceText('surplus', 0)).toBe('Te sobran $ 0');
    expect(balanceText('shortfall', -200000)).toBe('Te faltan $ 200.000');
  });

  it('etiqueta de la opción del selector', () => {
    expect(periodChoiceLabel(2, biweekly)).toBe('Sueldo 2 (llega el 30)');
  });
});

describe('validatePayForm', () => {
  it('acepta quincenal y mensual válidos', () => {
    expect(validatePayForm(form())).toEqual({});
    expect(validatePayForm(form({ frequency: 'monthly', day1: '1', day2: '' }))).toEqual({});
  });

  it('en mensual ignora el segundo día', () => {
    expect(validatePayForm(form({ frequency: 'monthly', day2: 'xx' }))).toEqual({});
  });

  it('rechaza días fuera de rango o con texto', () => {
    expect(validatePayForm(form({ day1: '0' })).day1).toBeDefined();
    expect(validatePayForm(form({ day1: '32' })).day1).toBeDefined();
    expect(validatePayForm(form({ day1: '' })).day1).toBeDefined();
    expect(validatePayForm(form({ day1: '1.5' })).day1).toBeDefined();
    expect(validatePayForm(form({ day2: 'abc' })).day2).toBeDefined();
  });

  it('el segundo cobro debe ser posterior al primero', () => {
    expect(validatePayForm(form({ day1: '15', day2: '15' })).day2).toBeDefined();
    expect(validatePayForm(form({ day1: '20', day2: '10' })).day2).toBeDefined();
    expect(validatePayForm(form({ day1: '30', day2: '31' }))).toEqual({});
  });

  it('en quincenal los sueldos van los dos o ninguno', () => {
    expect(validatePayForm(form({ salary1: '1.000.000', salary2: '' })).salary2).toBeDefined();
    expect(validatePayForm(form({ salary1: '', salary2: '2.000.000' })).salary1).toBeDefined();
    expect(validatePayForm(form({ salary1: '1.000.000', salary2: '2.000.000' }))).toEqual({});
  });

  it('rechaza un sueldo enorme', () => {
    expect(validatePayForm(form({ frequency: 'monthly', salary1: '9.999.999.999.999' })).salary1).toBeDefined();
  });

  it('hasPayErrors', () => {
    expect(hasPayErrors({})).toBe(false);
    expect(hasPayErrors({ day1: 'x' })).toBe(true);
  });
});

describe('conversión del formulario', () => {
  it('arma la configuración', () => {
    expect(toPayConfig(form())).toEqual({ frequency: 'biweekly', payDays: [15, 30] });
    expect(toPayConfig(form({ frequency: 'monthly', day1: '7' }))).toEqual({ frequency: 'monthly', payDays: [7] });
  });

  it('arma los sueldos por defecto: uno por periodo o ninguno', () => {
    expect(toDefaultSalaries(form({ salary1: '1.000.000', salary2: '2.000.000' }))).toEqual([1000000, 2000000]);
    expect(toDefaultSalaries(form())).toEqual([]);
    expect(toDefaultSalaries(form({ frequency: 'monthly', salary1: '3.500.000' }))).toEqual([3500000]);
    // En mensual un segundo valor residual no se envía.
    expect(toDefaultSalaries(form({ frequency: 'monthly', salary1: '3.500.000', salary2: '9' }))).toEqual([3500000]);
  });

  it('rellena el formulario desde lo guardado', () => {
    expect(toPayForm(biweekly, [1000000, 2000000])).toEqual({
      frequency: 'biweekly',
      day1: '15',
      day2: '30',
      salary1: '1.000.000',
      salary2: '2.000.000',
    });
    expect(toPayForm(monthly, [])).toEqual({ frequency: 'monthly', day1: '5', day2: '', salary1: '', salary2: '' });
  });
});

describe('effectiveSalaries', () => {
  it('usa el sueldo del mes y, si no hay, el por defecto', () => {
    expect(effectiveSalaries([{ periodIndex: 1, amount: 900 }], [1000, 2000], biweekly)).toEqual([
      { periodIndex: 1, amount: 900, isDefault: false },
      { periodIndex: 2, amount: 2000, isDefault: true },
    ]);
  });

  it('omite el periodo sin sueldo ni valor por defecto', () => {
    expect(effectiveSalaries([], [], biweekly)).toEqual([]);
    expect(effectiveSalaries([{ periodIndex: 2, amount: 5 }], [], biweekly)).toEqual([
      { periodIndex: 2, amount: 5, isDefault: false },
    ]);
  });

  it('en mensual ignora el segundo periodo guardado', () => {
    expect(
      effectiveSalaries(
        [
          { periodIndex: 1, amount: 10 },
          { periodIndex: 2, amount: 20 },
        ],
        [],
        monthly,
      ),
    ).toEqual([{ periodIndex: 1, amount: 10, isDefault: false }]);
  });
});

describe('validateSalary', () => {
  it('exige un monto entre 1 y el tope', () => {
    expect(validateSalary('')).toBeDefined();
    expect(validateSalary('0')).toBeDefined();
    expect(validateSalary('1.500.000')).toBeUndefined();
    expect(validateSalary('9.999.999.999.999')).toBeDefined();
  });
});
