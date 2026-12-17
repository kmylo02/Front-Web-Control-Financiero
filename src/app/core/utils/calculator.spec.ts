import {
  CALC_INITIAL,
  CalcKey,
  CalcState,
  DIV_ZERO_MESSAGE,
  TOO_BIG_MESSAGE,
  copyValue,
  displayText,
  evaluate,
  formatExpr,
  formatNumber,
  keyFromKeyboard,
  pressKey,
  previewText,
} from './calculator';

function type(keys: string, from: CalcState = CALC_INITIAL): CalcState {
  const list = keys.split(' ') as CalcKey[];
  return list.reduce((s, k) => pressKey(s, k), from);
}

describe('calculator', () => {
  describe('evaluate', () => {
    it('respeta la precedencia de × y ÷', () => {
      expect(evaluate('2+3*4')).toBe(14);
      expect(evaluate('10-6/2')).toBe(7);
      expect(evaluate('2*3+4*5')).toBe(26);
    });

    it('suma los montos del ejemplo del diseño', () => {
      expect(evaluate('1850000+275000+420000')).toBe(2545000);
    });

    it('maneja el menos al inicio y un operador final', () => {
      expect(evaluate('-5+2')).toBe(-3);
      expect(evaluate('5+')).toBe(5);
      expect(evaluate('')).toBeNull();
      expect(evaluate('+')).toBeNull();
    });

    it('la división por cero no rompe: da NaN', () => {
      expect(Number.isNaN(evaluate('5/0'))).toBe(true);
      expect(Number.isNaN(evaluate('1+5/0'))).toBe(true);
    });

    it('redondea a 2 decimales y evita el ruido de coma flotante', () => {
      expect(evaluate('0.1+0.2')).toBe(0.3);
      expect(evaluate('10/3')).toBe(3.33);
    });

    it('un número que no cabe da NaN en vez de Infinity', () => {
      expect(Number.isNaN(evaluate(`${'9'.repeat(200)}*${'9'.repeat(200)}`))).toBe(true);
    });
  });

  describe('formato', () => {
    it('agrupa miles con punto y decimales con coma', () => {
      expect(formatNumber('1234567')).toBe('1.234.567');
      expect(formatNumber('1234.5')).toBe('1.234,5');
      expect(formatNumber('-1000')).toBe('-1.000');
      expect(formatNumber('12')).toBe('12');
    });

    it('muestra los operadores con espacios y signos del diseño', () => {
      expect(formatExpr('1850000+275000*2')).toBe('1.850.000 + 275.000 × 2');
      expect(formatExpr('9/3-1')).toBe('9 ÷ 3 − 1');
      expect(formatExpr('-5+2')).toBe('-5 + 2');
    });

    it('la pantalla vacía muestra 0', () => {
      expect(displayText(CALC_INITIAL)).toBe('0');
    });
  });

  describe('teclas', () => {
    it('arma y calcula una suma', () => {
      const s = type('1 2 + 3 =');
      expect(s.expr).toBe('15');
      expect(s.history).toBe('12 + 3 =');
      expect(s.done).toBe(true);
    });

    it('un dígito después de un resultado empieza una cuenta nueva; un operador la continúa', () => {
      const done = type('5 + 5 =');
      expect(type('7', done).expr).toBe('7');
      expect(type('7', done).history).toBe('');
      expect(type('+ 1 =', done).expr).toBe('11');
    });

    it('no acepta ceros a la izquierda ni operadores seguidos', () => {
      expect(type('0 0 0 5').expr).toBe('5');
      expect(type('000').expr).toBe('');
      expect(type('5 + *').expr).toBe('5*');
      expect(type('+ 5').expr).toBe('5');
      expect(type('- 5').expr).toBe('-5');
    });

    it('la coma decimal: una sola por número, con 0 inicial', () => {
      expect(type('.').expr).toBe('0.');
      expect(type('1 . 5 . 2').expr).toBe('1.52');
      expect(type('3 + .').expr).toBe('3+0.');
    });

    it('limita los decimales y el largo', () => {
      expect(type('1 . 1 2 3 4 5').expr).toBe('1.1234');
      const long = type(Array(60).fill('1').join(' '));
      expect(long.expr.length).toBe(40);
    });

    it('el porcentaje divide el último número entre 100', () => {
      expect(type('5 0 %').expr).toBe('0.5');
      expect(type('2 0 0 + 1 5 %').expr).toBe('200+0.15');
      expect(type('%').expr).toBe('');
    });

    it('borrar quita el último carácter; C lo borra todo; borrar sobre un resultado limpia', () => {
      expect(type('1 2 3 del').expr).toBe('12');
      expect(type('1 2 3 C')).toEqual(CALC_INITIAL);
      expect(type('5 + 5 = del')).toEqual(CALC_INITIAL);
    });

    it('la división por cero muestra el aviso y la siguiente tecla lo quita', () => {
      const s = type('5 / 0 =');
      expect(s.error).toBe(DIV_ZERO_MESSAGE);
      expect(s.expr).toBe('');
      expect(type('3', s).error).toBe('');
      expect(type('3', s).expr).toBe('3');
    });

    it('"=" sin nada que calcular no cambia el estado', () => {
      expect(type('=')).toEqual(CALC_INITIAL);
    });

    it('no modifica el estado anterior', () => {
      const before = type('1 2');
      const snapshot = { ...before };
      pressKey(before, '3');
      expect(before).toEqual(snapshot);
    });
  });

  describe('vista previa y copia', () => {
    it('muestra el resultado parcial mientras hay una operación', () => {
      expect(previewText(type('1 0 0 0 + 5 0 0'))).toBe('= 1.500');
      expect(previewText(type('1 0 0'))).toBe('');
      expect(previewText(type('5 + 5 ='))).toBe('');
    });

    it('copia un entero sin separadores', () => {
      expect(copyValue(type('1 8 5 0 0 0 0 + 2 7 5 0 0 0'))).toBe('2125000');
      expect(copyValue(type('1 0 / 3'))).toBe('3');
      expect(copyValue(type('1 5 0 0 . 5'))).toBe('1501');
    });

    it('no copia si no hay un monto válido', () => {
      expect(copyValue(CALC_INITIAL)).toBeNull();
      expect(copyValue(type('5 - 9'))).toBeNull();
      expect(copyValue(type('5 / 0 ='))).toBeNull();
    });
  });

  describe('teclado físico', () => {
    it('traduce las teclas del diseño', () => {
      expect(keyFromKeyboard({ key: '7' })).toBe('7');
      expect(keyFromKeyboard({ key: ',' })).toBe('.');
      expect(keyFromKeyboard({ key: 'x' })).toBe('*');
      expect(keyFromKeyboard({ key: 'Enter' })).toBe('=');
      expect(keyFromKeyboard({ key: 'Backspace' })).toBe('del');
      expect(keyFromKeyboard({ key: 'Delete' })).toBe('C');
      expect(keyFromKeyboard({ key: 'Escape' })).toBe('close');
      expect(keyFromKeyboard({ key: 'a' })).toBeNull();
    });
  });

  describe('correcciones de la revisión', () => {
    it('la coma recién tecleada se ve antes del siguiente dígito', () => {
      expect(displayText(type('.'))).toBe('0,');
      expect(displayText(type('1 .'))).toBe('1,');
      expect(formatExpr('3+0.')).toBe('3 + 0,');
    });

    it('un resultado enorme avisa en vez de pasar a notación científica', () => {
      const big = '9'.repeat(18);
      const s = type([...big].join(' ') + ' * ' + [...big].join(' ') + ' =');
      expect(s.error).toBe(TOO_BIG_MESSAGE);
      expect(s.expr).toBe('');
      expect(copyValue(type([...big].join(' ') + ' * ' + [...big].join(' ')))).toBeNull();
    });

    it('copia sin doble redondeo', () => {
      expect(copyValue(type('0 . 4 9 5 1'))).toBe('0');
      expect(copyValue(type('2 . 4 9 9'))).toBe('2');
    });

    it('redondea a centavos igual para positivos y negativos', () => {
      expect(evaluate('1.005*1')).toBe(1.01);
      expect(evaluate('0-2.005')).toBe(-2.01);
    });

    it('permite un menos como signo después de × ÷ +', () => {
      expect(type('5 * -').expr).toBe('5*-');
      expect(type('5 * - 3 =').expr).toBe('-15');
      expect(type('5 + - 3 =').expr).toBe('2');
      expect(type('5 * - -').expr).toBe('5*-');
      expect(type('5 * - +').expr).toBe('5+');
      expect(formatExpr('5*-3')).toBe('5 × -3');
    });

    it('"000" y "=" repetidos no destruyen un resultado', () => {
      const done = type('5 + 5 =');
      expect(type('000', done)).toEqual(done);
      expect(type('=', done)).toEqual(done);
    });

    it('el porcentaje limpia el historial anterior', () => {
      expect(type('5 + 5 = + 5 0 %').history).toBe('');
    });

    it('un operador suelto al final no se muestra como división por cero', () => {
      expect(evaluate('5*-')).toBe(5);
      expect(type('5 * - =').error).toBe('');
    });

    it('el estado inicial no se puede modificar', () => {
      expect(Object.isFrozen(CALC_INITIAL)).toBe(true);
    });
  });
});
