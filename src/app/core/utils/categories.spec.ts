import { Category } from '../models';
import { countByStatus, initialOf, nameTaken, usesText, visibleCategories } from './categories';

const cat = (name: string, over: Partial<Category> = {}): Category => ({
  _id: name,
  name,
  type: 'expense',
  icon: 'x',
  color: '#12A06A',
  isDefault: false,
  ...over,
});

describe('categories utils', () => {
  const list = [
    cat('Mascotas'),
    cat('Salario', { type: 'income' }),
    cat('Viajes', { type: 'both' }),
    cat('Gimnasio antiguo', { isActive: false }),
    cat('Árbol de Navidad'),
  ];

  it('usesText respeta singular, plural y cero', () => {
    expect(usesText(0)).toBe('Sin movimientos');
    expect(usesText(undefined)).toBe('Sin movimientos');
    expect(usesText(1)).toBe('1 movimiento');
    expect(usesText(48)).toBe('48 movimientos');
  });

  it('un documento sin isActive cuenta como activo', () => {
    expect(countByStatus(list)).toEqual({ active: 4, inactive: 1 });
  });

  it('visibleCategories filtra por pestaña, tipo (incluye "ambos") y búsqueda sin tildes', () => {
    expect(visibleCategories(list, 'inactive', 'all', '').map(c => c.name)).toEqual(['Gimnasio antiguo']);
    expect(visibleCategories(list, 'active', 'income', '').map(c => c.name)).toEqual(['Salario', 'Viajes']);
    expect(visibleCategories(list, 'active', 'expense', '').map(c => c.name)).toEqual([
      'Árbol de Navidad',
      'Mascotas',
      'Viajes',
    ]);
    expect(visibleCategories(list, 'active', 'all', 'arbol').map(c => c.name)).toEqual(['Árbol de Navidad']);
    expect(visibleCategories(list, 'active', 'all', '  MASC ').map(c => c.name)).toEqual(['Mascotas']);
  });

  it('nameTaken ignora mayúsculas y tildes, cuenta inactivas y excluye la propia', () => {
    expect(nameTaken(list, 'mascotas')).toBeTrue();
    expect(nameTaken(list, 'GIMNASIO ANTIGUO')).toBeTrue();
    expect(nameTaken(list, 'arbol de navidad')).toBeTrue();
    expect(nameTaken(list, 'Mascotas', 'Mascotas')).toBeFalse();
    expect(nameTaken(list, '   ')).toBeFalse();
    expect(nameTaken(list, 'Otra')).toBeFalse();
  });

  it('initialOf', () => {
    expect(initialOf(' ropa')).toBe('R');
    expect(initialOf('')).toBe('N');
  });
});
