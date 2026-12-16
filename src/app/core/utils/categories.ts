import { Category } from '../models';

/** Colores de §4 (Verde, Ámbar, Rojo, Azul, Violeta, Rosa, Turquesa, Café). */
export const CATEGORY_COLORS: readonly { hex: string; name: string }[] = [
  { hex: '#12A06A', name: 'Verde' },
  { hex: '#DC8A0E', name: 'Ámbar' },
  { hex: '#D92D20', name: 'Rojo' },
  { hex: '#2563EB', name: 'Azul' },
  { hex: '#7C3AED', name: 'Violeta' },
  { hex: '#DB2777', name: 'Rosa' },
  { hex: '#0891B2', name: 'Turquesa' },
  { hex: '#A16207', name: 'Café' },
];

export type CategoryKind = Category['type'];
export type TypeFilter = 'all' | 'expense' | 'income';
export type StatusTab = 'active' | 'inactive';

export const CATEGORY_TYPE_LABEL: Record<CategoryKind, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  both: 'Gasto e ingreso',
};

export function isActive(c: Category): boolean {
  return c.isActive !== false;
}

/** "Sin movimientos", "1 movimiento", "48 movimientos". */
export function usesText(n: number | undefined): string {
  const count = n ?? 0;
  if (count === 0) return 'Sin movimientos';
  return `${count} ${count === 1 ? 'movimiento' : 'movimientos'}`;
}

export function initialOf(name: string): string {
  return (name.trim().charAt(0) || 'N').toUpperCase();
}

/** Sin mayúsculas ni tildes, para buscar y comparar nombres. */
export function normalizeName(text: string): string {
  return text
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function countByStatus(list: readonly Category[]): { active: number; inactive: number } {
  const active = list.filter(isActive).length;
  return { active, inactive: list.length - active };
}

/** Aplica pestaña, tipo y búsqueda; orden alfabético en español. */
export function visibleCategories(
  list: readonly Category[],
  status: StatusTab,
  type: TypeFilter,
  query: string,
): Category[] {
  const q = normalizeName(query);
  return list
    .filter(c => (status === 'active' ? isActive(c) : !isActive(c)))
    .filter(c => type === 'all' || c.type === type || c.type === 'both')
    .filter(c => !q || normalizeName(c.name).includes(q))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** ¿Ya existe otra categoría con ese nombre? Cuenta también las inactivas. */
export function nameTaken(list: readonly Category[], name: string, exceptId?: string | null): boolean {
  const n = normalizeName(name);
  return !!n && list.some(c => c._id !== exceptId && normalizeName(c.name) === n);
}
