import { HIDDEN_PATHS, MOBILE_MORE, MOBILE_TABS, NAV_ITEMS, initialsOf } from './nav-items';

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

  it('la barra móvil deja dos pestañas a cada lado del "+"', () => {
    // La barra pinta tabs[0..1], el "+", tabs[2..] y "Más": con tres pestañas queda simétrica.
    expect(MOBILE_TABS.length).toBe(3);
  });

  it('las secciones ocultas no aparecen en ningún menú', () => {
    const shown = [...NAV_ITEMS, ...MOBILE_TABS, ...MOBILE_MORE].map((i) => i.path);
    expect(HIDDEN_PATHS.length).toBeGreaterThan(0);
    expect(HIDDEN_PATHS.some((p) => shown.includes(p))).toBeFalse();
  });

  it('ninguna ruta del menú se repite dentro de un mismo menú', () => {
    for (const menu of [NAV_ITEMS, [...MOBILE_TABS, ...MOBILE_MORE]]) {
      const paths = menu.map((i) => i.path);
      expect(new Set(paths).size).toBe(paths.length);
    }
  });
});
