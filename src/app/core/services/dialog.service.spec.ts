import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DialogService } from './dialog.service';

describe('DialogService', () => {
  let service: DialogService;

  beforeEach(() => {
    service = TestBed.inject(DialogService);
  });

  it('confirm(title, text) mantiene la firma anterior: botón "Eliminar" en rojo', async () => {
    const result = service.confirm('¿Eliminar este gasto?', 'No se puede deshacer.');
    const req = service.pendingConfirm();
    expect(req).toEqual(
      jasmine.objectContaining({
        title: '¿Eliminar este gasto?',
        text: 'No se puede deshacer.',
        confirmText: 'Eliminar',
        cancelText: 'Cancelar',
        tone: 'danger',
        icon: 'trash-lines',
      }),
    );
    req!.resolve(true);
    expect(await result).toBeTrue();
    expect(service.pendingConfirm()).toBeNull();
  });

  it('confirm con tono ámbar usa el ícono de advertencia', () => {
    void service.confirm({ title: '¿Inactivar «Ropa»?', confirmText: 'Inactivar', tone: 'warning' });
    expect(service.pendingConfirm()?.icon).toBe('alert-triangle');
  });

  it('una confirmación nueva cancela la anterior', async () => {
    const first = service.confirm('Primera');
    const second = service.confirm('Segunda');
    expect(await first).toBeFalse();
    service.pendingConfirm()!.resolve(true);
    expect(await second).toBeTrue();
  });

  it('success() muestra un aviso que se cierra solo y cumple la promesa', fakeAsync(() => {
    let done = false;
    void service.success('Gasto guardado').then(() => (done = true));
    expect(service.toasts().length).toBe(1);
    expect(service.toasts()[0].kind).toBe('success');

    tick(4000);
    expect(service.toasts().length).toBe(0);
    expect(done).toBeTrue();
  }));

  it('el tono "primary" no usa rojo ni papelera', () => {
    void service.confirm({ title: '¿Copiar?', confirmText: 'Copiar', tone: 'primary' });
    expect(service.pendingConfirm()?.icon).toBe('info');
  });

  it('error() no se cierra solo (WCAG 2.2.1)', fakeAsync(() => {
    void service.error('No se pudo guardar');
    tick(60000);
    expect(service.toasts().length).toBe(1);
    service.dismissToast(service.toasts()[0].id);
  }));

  it('holdToast/releaseToast pausan y reanudan el cierre de un aviso de éxito', fakeAsync(() => {
    void service.success('Guardado');
    const [toast] = service.toasts();
    tick(3000);
    service.holdToast(toast.id);
    tick(10000);
    expect(service.toasts().length).toBe(1);
    service.releaseToast(toast.id);
    tick(4000);
    expect(service.toasts().length).toBe(0);
  }));

  it('dismissToast() cierra un aviso antes de tiempo', fakeAsync(() => {
    void service.error('No se pudo guardar');
    const [toast] = service.toasts();
    service.dismissToast(toast.id);
    expect(service.toasts().length).toBe(0);
    tick(10000);
  }));
});
