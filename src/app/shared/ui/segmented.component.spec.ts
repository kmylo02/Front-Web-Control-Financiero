import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SegmentedComponent, SegmentOption } from './segmented.component';

@Component({
  imports: [SegmentedComponent],
  template: `<cf-segmented label="Estado" [options]="options" [(value)]="value" />`,
})
class HostComponent {
  options: SegmentOption[] = [
    { value: 'active', label: 'Activas', count: 12 },
    { value: 'inactive', label: 'Inactivas', count: 2 },
    { value: 'all', label: 'Todas' },
  ];
  value = signal('active');
}

describe('SegmentedComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let tabs: HTMLButtonElement[];

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    tabs = Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]'));
  });

  afterEach(() => fixture.nativeElement.remove());

  const press = (key: string) => {
    tabs[0].parentElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  };

  it('expone tablist/tab con aria-selected y una sola pestaña en el orden de Tab', () => {
    expect(fixture.nativeElement.querySelector('[role="tablist"]').getAttribute('aria-label')).toBe('Estado');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    expect(tabs[0].textContent).toContain('12');
  });

  it('clic selecciona y actualiza el valor enlazado', () => {
    tabs[1].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.value()).toBe('inactive');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
  });

  it('flechas, Inicio y Fin mueven la selección y el foco (con vuelta)', () => {
    press('ArrowLeft');
    expect(fixture.componentInstance.value()).toBe('all');
    expect(document.activeElement).toBe(tabs[2]);
    press('ArrowRight');
    expect(fixture.componentInstance.value()).toBe('active');
    press('End');
    expect(fixture.componentInstance.value()).toBe('all');
    press('Home');
    expect(fixture.componentInstance.value()).toBe('active');
  });
});
