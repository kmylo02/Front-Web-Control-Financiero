import {
  AppNotification,
  dueDaysLabel,
  groupNotifications,
  notifAction,
  notifInfo,
  notifTime,
  unreadText,
  withRead,
} from './notifications';

const NOW = new Date(2026, 9, 15, 12, 0); // 15 de octubre de 2026, 12:00 local

function n(id: string, createdAt: Date, read = false): AppNotification {
  return { _id: id, type: 'payment_due', title: 't', message: 'm', link: '/agenda', read, readAt: null, createdAt: createdAt.toISOString() };
}

describe('notifications utils', () => {
  it('agrupa en Hoy, Esta semana y Antes', () => {
    const groups = groupNotifications(
      [
        n('a', new Date(2026, 9, 15, 7)),
        n('b', new Date(2026, 9, 14, 23)),
        n('c', new Date(2026, 9, 9, 8)), // 6 días antes: aún esta semana
        n('d', new Date(2026, 9, 8, 8)),
      ],
      NOW,
    );
    expect(groups.map(g => g.label)).toEqual(['Hoy', 'Esta semana', 'Antes']);
    expect(groups[0].items.map(i => i._id)).toEqual(['a']);
    expect(groups[1].items.map(i => i._id)).toEqual(['b', 'c']);
    expect(groups[2].items.map(i => i._id)).toEqual(['d']);
  });

  it('omite los grupos vacíos', () => {
    const groups = groupNotifications([n('a', new Date(2026, 9, 15, 7))], NOW);
    expect(groups.length).toBe(1);
    expect(groupNotifications([], NOW)).toEqual([]);
  });

  it('da ícono y tono por tipo, con uno por defecto', () => {
    expect(notifInfo('payment_overdue')).toEqual({ icon: 'alert-triangle', tone: 'danger' });
    expect(notifInfo('algo_nuevo')).toEqual({ icon: 'bell', tone: 'info' });
  });

  it('resuelve la acción según el destino', () => {
    expect(notifAction('/budgets', 'web')).toEqual({ label: 'Ver presupuesto', path: '/budgets' });
    expect(notifAction('/budgets', 'mobile')).toEqual({ label: 'Ver presupuesto', path: '/tabs/presupuesto' });
    expect(notifAction('/desconocido', 'web')).toBeNull();
    expect(notifAction(null, 'web')).toBeNull();
  });

  it('muestra solo la hora si es de hoy y la fecha si no', () => {
    const today = notifTime(new Date(2026, 9, 15, 7, 5).toISOString(), NOW);
    expect(today).not.toContain('oct');
    const before = notifTime(new Date(2026, 9, 12, 7, 5).toISOString(), NOW);
    expect(before).toContain('12');
    expect(before).toContain('oct');
  });

  it('redacta el contador y la anticipación', () => {
    expect(unreadText(0)).toBe('Estás al día');
    expect(unreadText(1)).toBe('1 sin leer');
    expect(unreadText(4)).toBe('4 sin leer');
    expect(dueDaysLabel(1)).toBe('1 día antes');
    expect(dueDaysLabel(3)).toBe('3 días antes');
  });

  it('marca una como leída sin tocar las demás', () => {
    const list = [n('a', NOW), n('b', NOW)];
    const next = withRead(list, 'a', '2026-10-15T12:00:00.000Z');
    expect(next[0].read).toBe(true);
    expect(next[0].readAt).toBe('2026-10-15T12:00:00.000Z');
    expect(next[1].read).toBe(false);
    expect(list[0].read).toBe(false);
  });
});
