/**
 * Motor de la calculadora flotante (§2.3). Puro y sin `eval`: la expresión se guarda como
 * texto ("1850000+275000*2", con "." decimal) y se evalúa con precedencia de × y ÷.
 * Compartido entre la web y la app móvil.
 */

export interface CalcState {
  /** Expresión en curso; tras "=" contiene el resultado. */
  expr: string;
  /** Operación ya calculada, para mostrarla arriba ("1.000 + 2 ="). */
  history: string;
  /** Mensaje si el último cálculo no se pudo hacer (división por cero). */
  error: string;
  /** El texto de `expr` es un resultado: un dígito nuevo empieza de cero. */
  done: boolean;
}

export const CALC_INITIAL: CalcState = Object.freeze({ expr: '', history: '', error: '', done: false });

export type CalcOp = '+' | '-' | '*' | '/';
export type CalcKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | '000' | '.' | CalcOp | '%' | 'del' | 'C' | '=';

export const DIV_ZERO_MESSAGE = 'No se puede dividir por cero';
export const TOO_BIG_MESSAGE = 'El número es demasiado grande';

/** Largo máximo de la expresión y decimales que se aceptan al teclear. */
const MAX_LENGTH = 40;
const MAX_DECIMALS = 4;

const isOp = (c: string): c is CalcOp => c === '+' || c === '-' || c === '*' || c === '/';
// "1." también cuenta: la coma recién tecleada debe verse antes del siguiente dígito.
const TOKEN = /\d+(?:\.\d*)?|[+\-*/]/g;

interface Computed {
  /** Resultado sin redondear; null si no hay nada que calcular. */
  value: number | null;
  error?: 'zero' | 'big';
}

function compute(expr: string): Computed {
  const none: Computed = { value: null };
  const tokens = expr.match(TOKEN);
  if (!tokens) return none;
  // Se quita un operador final ("5+" → "5").
  while (tokens.length > 0 && isOp(tokens[tokens.length - 1])) tokens.pop();
  if (tokens.length === 0) return none;

  const numbers: number[] = [];
  const ops: CalcOp[] = [];
  let expectNumber = true;
  let sign = 1;
  for (const t of tokens) {
    if (expectNumber) {
      if (t === '-') {
        sign = -sign;
        continue;
      }
      if (isOp(t)) return none;
      numbers.push(sign * parseFloat(t));
      sign = 1;
      expectNumber = false;
    } else {
      if (!isOp(t)) return none;
      ops.push(t);
      expectNumber = true;
    }
  }
  if (numbers.length === 0) return none;

  // Primero × y ÷, de izquierda a derecha.
  const terms: number[] = [numbers[0]];
  const adds: ('+' | '-')[] = [];
  for (let i = 0; i < ops.length; i++) {
    const b = numbers[i + 1];
    const op = ops[i];
    if (op === '*') terms[terms.length - 1] *= b;
    else if (op === '/') {
      if (b === 0) return { value: null, error: 'zero' };
      terms[terms.length - 1] /= b;
    } else {
      adds.push(op);
      terms.push(b);
    }
  }
  let result = terms[0];
  adds.forEach((op, i) => {
    result = op === '+' ? result + terms[i + 1] : result - terms[i + 1];
  });
  // Más allá de este tope la coma flotante ya no es exacta: se avisa en vez de mostrar notación científica.
  if (!Number.isFinite(result) || Math.abs(result) > Number.MAX_SAFE_INTEGER) {
    return { value: null, error: 'big' };
  }
  return { value: result };
}

/** Redondeo a centavos "hacia afuera" del cero, simétrico para negativos. */
function round2(n: number): number {
  const r = Math.sign(n) * (Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100);
  return r === 0 ? 0 : r;
}

/**
 * Resultado de la expresión redondeado a 2 decimales. null si no hay nada que calcular;
 * NaN si se divide por cero o el número no cabe.
 */
export function evaluate(expr: string): number | null {
  const c = compute(expr);
  if (c.error) return NaN;
  return c.value === null ? null : round2(c.value);
}

/** "1234567.5" → "1.234.567,5" (separadores de Colombia). */
export function formatNumber(text: string): string {
  if (text === '' || text === '-') return text;
  const negative = text.startsWith('-');
  const [int, dec] = (negative ? text.slice(1) : text).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}${grouped}${dec !== undefined ? `,${dec}` : ''}`;
}

/** Expresión legible: "1850000+275000*2" → "1.850.000 + 275.000 × 2". */
export function formatExpr(expr: string): string {
  const tokens = expr.match(TOKEN) ?? [];
  let out = '';
  let afterNumber = false;
  for (const t of tokens) {
    if (!isOp(t)) {
      out += formatNumber(t);
      afterNumber = true;
      continue;
    }
    if (t === '-' && !afterNumber) out += '-';
    else out += ` ${t === '*' ? '×' : t === '/' ? '÷' : t === '-' ? '−' : '+'} `;
    afterNumber = false;
  }
  return out;
}

/** Lo que va en la pantalla grande. */
export function displayText(state: CalcState): string {
  return state.expr === '' ? '0' : formatExpr(state.expr);
}

/** "= 2.125.000" mientras hay una operación a medias; vacío si no la hay. */
export function previewText(state: CalcState): string {
  if (state.done || !/[+\-*/]/.test(state.expr.slice(1))) return '';
  const r = evaluate(state.expr);
  return r === null || Number.isNaN(r) ? '' : `= ${formatNumber(String(r))}`;
}

/** Número entero, sin separadores, listo para pegar en un monto. null si no hay un monto válido. */
export function copyValue(state: CalcState): string | null {
  const r = compute(state.expr).value;
  if (r === null || r < 0) return null;
  return String(Math.round(r));
}

/** Texto de "Resultado actual" para lectores de pantalla. */
export function resultText(state: CalcState): string {
  if (state.error) return state.error;
  const r = evaluate(state.expr);
  return r === null || Number.isNaN(r) ? '' : formatNumber(String(r));
}

function trailingNumber(expr: string): string {
  return /(\d+(?:\.\d*)?)$/.exec(expr)?.[1] ?? '';
}

/** Aplica una tecla y devuelve el estado nuevo (nunca modifica el anterior). */
export function pressKey(prev: CalcState, key: CalcKey): CalcState {
  const state: CalcState = prev.error ? { ...prev, error: '' } : prev;
  const { expr } = state;
  const last = expr.slice(-1);

  if (key === 'C') return CALC_INITIAL;

  if (key === 'del') {
    if (state.done) return { ...CALC_INITIAL };
    return { ...state, expr: expr.slice(0, -1), history: '' };
  }

  if (key === '=') {
    // Un resultado ya calculado no se vuelve a calcular ("=" repetido).
    if (state.done) return state;
    const c = compute(expr);
    if (c.value === null && !c.error) return state;
    const history = `${formatExpr(expr)} =`;
    if (c.error) {
      return { expr: '', history, error: c.error === 'big' ? TOO_BIG_MESSAGE : DIV_ZERO_MESSAGE, done: false };
    }
    return { expr: String(round2(c.value as number)), history, error: '', done: true };
  }

  if (key === '%') {
    const n = trailingNumber(expr);
    if (!n) return state;
    const pct = String(+(parseFloat(n) / 100).toFixed(8));
    return { ...state, expr: expr.slice(0, -n.length) + pct, history: '', done: false };
  }

  if (isOp(key)) {
    if (expr === '') return key === '-' ? { ...state, expr: '-' } : state;
    if (expr === '-') return state;
    // "5 × −3": el menos después de × ÷ + se queda como signo del número que sigue.
    if (key === '-' && (last === '*' || last === '/' || last === '+') && !isOp(expr.slice(-2, -1))) {
      return { ...state, expr: expr + key, history: '', done: false };
    }
    // Ya hay un signo de número tras el operador: otro menos no cambia nada.
    if (key === '-' && last === '-' && isOp(expr.slice(-2, -1))) return state;
    return {
      expr: expr.replace(/[+\-*/]+$/, '') + key,
      history: '',
      error: '',
      done: false,
    };
  }

  // Desde aquí, dígitos y coma. Tras un resultado se empieza una cuenta nueva.
  const base: CalcState = state.done ? { ...CALC_INITIAL } : state;
  const e = base.expr;
  if (key === '000' && state.done) return state;
  if (key === '.') {
    const n = trailingNumber(e);
    if (n.includes('.')) return base;
    if (e.length >= MAX_LENGTH) return base;
    return { ...base, expr: e + (n ? '.' : '0.'), history: state.done ? '' : base.history };
  }
  if (e.length >= MAX_LENGTH) return base;
  const n = trailingNumber(e);
  if (n.includes('.')) {
    if (n.length - n.indexOf('.') - 1 >= MAX_DECIMALS) return base;
    return { ...base, expr: e + key, history: '' };
  }
  if (key === '000') {
    // Sin ceros a la izquierda: solo después de un número distinto de cero.
    return n === '' || n === '0' ? base : { ...base, expr: e + key, history: '' };
  }
  if (n === '0') return { ...base, expr: e.slice(0, -1) + key, history: '' };
  return { ...base, expr: e + key, history: '' };
}

/** Tecla del teclado físico → tecla de la calculadora (null si no aplica). */
export function keyFromKeyboard(event: { key: string }): CalcKey | 'close' | null {
  const k = event.key;
  if (/^\d$/.test(k)) return k as CalcKey;
  switch (k) {
    case ',':
    case '.':
      return '.';
    case '+':
    case '-':
    case '*':
    case '/':
      return k;
    case 'x':
    case 'X':
      return '*';
    case '%':
      return '%';
    case 'Enter':
    case '=':
      return '=';
    case 'Backspace':
      return 'del';
    case 'Delete':
    case 'c':
    case 'C':
      return 'C';
    case 'Escape':
      return 'close';
    default:
      return null;
  }
}
