import { MOBILE_MORE, MOBILE_TABS, NAV_ITEMS, initialsOf } from './nav-items';

describe('nav-items', () => {
  it('initialsOf usa la primera y la última palabra del nombre', () => {
    expect(initialsOf('Camilo Prieto')).toBe('CP');
    expect(initialsOf('  ana maría  gómez ')).toBe('AG');
    expect(initialsOf('Camilo')).toBe('CA');
    expect(initialsOf('')).toBe('·');
    expect(initialsOf(null)).toBe('·');
  });

  it('el menú móvil cubre todas las secciones del TopNav', () => {
    const mobile = new Set([...MOBILE_TABS, ...MOBILE_MORE].map((i) => i.path));
    expect(NAV_ITEMS.every((i) => mobile.has(i.path))).toBeTrue();
  });
});
