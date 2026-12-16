import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogComponent } from './dialog.component';

@Component({
  imports: [DialogComponent],
  template: `
    <button id="opener" (click)="open.set(true)">Abrir</button>
    @if (open()) {
      <cf-dialog heading="Nuevo gasto" description="Registra un gasto" (dismiss)="dismissed = dismissed + 1; open.set(false)">
        <input id="first" />
        <div cfDialogFooter>
          <button id="cancel" cfAutofocus>Cancelar</button>
          <button id="save">Guardar</button>
        </div>
      </cf-dialog>
    }
  `,
})
class HostComponent {
  open = signal(false);
  dismissed = 0;
}

describe('DialogComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel);

  function key(target: Element, k: string, shift = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: k, shiftKey: shift, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    $('#opener')!.focus();
    host.open.set(true);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.nativeElement.remove();
    document.body.classList.remove('cf-scroll-locked');
  });

  it('se anuncia como diálogo modal con título y descripción', () => {
    const panel = $('section[role="dialog"]')!;
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect($('#' + panel.getAttribute('aria-labelledby'))!.textContent).toContain('Nuevo gasto');
    expect($('#' + panel.getAttribute('aria-describedby'))!.textContent).toContain('Registra un gasto');
  });

  it('enfoca [cfAutofocus] al abrir y bloquea el scroll de fondo', () => {
    expect(document.activeElement?.id).toBe('cancel');
    expect(document.body.classList).toContain('cf-scroll-locked');
  });

  it('atrapa Tab: del último vuelve al primero y Shift+Tab al revés', () => {
    $('#save')!.focus();
    expect(key($('#save')!, 'Tab').defaultPrevented).toBeTrue();
    // El primero es el botón "Cerrar" del encabezado.
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar');

    expect(key(document.activeElement!, 'Tab', true).defaultPrevented).toBeTrue();
    expect(document.activeElement?.id).toBe('save');
  });

  it('Escape cierra y devuelve el foco al botón que lo abrió', () => {
    key($('#cancel')!, 'Escape');
    fixture.detectChanges();
    expect(host.dismissed).toBe(1);
    expect($('section[role="dialog"]')).toBeNull();
    expect(document.activeElement?.id).toBe('opener');
    expect(document.body.classList).not.toContain('cf-scroll-locked');
  });

  it('si el foco sale del diálogo (p. ej. a la página de atrás), vuelve al panel', () => {
    $('#opener')!.focus();
    const panel = $('section[role="dialog"]')!;
    expect(document.activeElement).toBe(panel);
    // Desde el panel, Tab y Escape siguen funcionando.
    key(panel, 'Escape');
    expect(host.dismissed).toBe(1);
  });

  it('si el botón de origen ya no existe, el foco va a #contenido', () => {
    const main = document.createElement('main');
    main.id = 'contenido';
    main.tabIndex = -1;
    document.body.appendChild(main);
    $('#opener')!.remove();

    host.open.set(false);
    fixture.detectChanges();

    expect(document.activeElement).toBe(main);
    main.remove();
  });

  it('clic en el fondo cierra; clic dentro del panel no', () => {
    $('section[role="dialog"]')!.click();
    expect(host.dismissed).toBe(0);
    $('.cf-dialog__backdrop')!.click();
    expect(host.dismissed).toBe(1);
  });
});
