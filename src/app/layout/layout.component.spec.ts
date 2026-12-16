import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LayoutComponent } from './layout.component';

/** matchMedia falso para simular el cruce del corte de 768px. */
function fakeMedia(initial: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const media = {
    matches: initial,
    addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
  };
  return {
    media,
    listeners,
    set(matches: boolean) {
      media.matches = matches;
      listeners.forEach((fn) => fn({ matches } as MediaQueryListEvent));
    },
  };
}

describe('LayoutComponent', () => {
  let fixture: ComponentFixture<LayoutComponent>;
  let mq: ReturnType<typeof fakeMedia>;
  const el = () => fixture.nativeElement as HTMLElement;

  function create(desktop: boolean): void {
    mq = fakeMedia(desktop);
    const real = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((q: string) =>
      q === '(min-width: 768px)' ? (mq.media as unknown as MediaQueryList) : real(q),
    );
    TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(LayoutComponent);
    document.body.appendChild(el());
    fixture.detectChanges();
  }

  afterEach(() => {
    el().remove();
    document.body.classList.remove('cf-scroll-locked');
  });

  it('monta solo la barra que corresponde al ancho', () => {
    create(true);
    expect(el().querySelector('cf-top-nav')).not.toBeNull();
    expect(el().querySelector('cf-mobile-nav')).toBeNull();
  });

  it('al pasar a escritorio con la hoja "Más" abierta, la cierra y libera el scroll', () => {
    create(false);
    el().querySelector<HTMLButtonElement>('cf-mobile-nav button[aria-haspopup="dialog"]')!.click();
    fixture.detectChanges();
    expect(document.body.classList).toContain('cf-scroll-locked');

    mq.set(true);
    fixture.detectChanges();

    expect(el().querySelector('cf-mobile-nav')).toBeNull();
    expect(el().querySelector('cf-dialog')).toBeNull();
    expect(document.body.classList).not.toContain('cf-scroll-locked');
  });

  it('quita el listener de matchMedia al destruirse', () => {
    create(true);
    expect(mq.listeners.size).toBe(1);
    fixture.destroy();
    expect(mq.listeners.size).toBe(0);
  });
});
