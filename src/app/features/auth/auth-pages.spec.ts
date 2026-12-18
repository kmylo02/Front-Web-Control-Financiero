import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';
import { of } from 'rxjs';

const base = `${environment.apiUrl}/auth`;
const user = { id: '1', name: 'Ana', email: 'a@b.co', currency: 'COP', themePreference: 'light' as const };

function setup<T>(component: new () => T, token?: string | null) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { queryParamMap: convertToParamMap(token ? { token } : {}) },
          paramMap: of(convertToParamMap({ doc: 'privacidad' })),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(component) as ComponentFixture<T>;
  const router = TestBed.inject(Router);
  spyOn(router, 'navigate').and.resolveTo(true);
  spyOn(router, 'navigateByUrl').and.resolveTo(true);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, ctrl: TestBed.inject(HttpTestingController), router };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('Pantallas de acceso (solo web)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  describe('LoginComponent', () => {
    it('no envía con campos vacíos y muestra los errores con role=alert', () => {
      const { fixture, el, ctrl } = setup(LoginComponent);
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      expect(el.querySelectorAll('[role="alert"]').length).toBe(2);
      ctrl.expectNone(`${base}/login`);
    });

    it('entra y va al resumen', () => {
      const { fixture, el, ctrl, router } = setup(LoginComponent);
      type(el, '#login-email', ' a@b.co ');
      type(el, '#login-password', 'clave-segura-1');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      expect(el.querySelector('button[type="submit"]')!.textContent).toContain('Ingresando…');
      const req = ctrl.expectOne(`${base}/login`);
      expect(req.request.body).toEqual({ email: 'a@b.co', password: 'clave-segura-1' });
      req.flush({ access_token: 't', user: { ...user, mustAcceptTerms: false } });
      expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('si faltan términos por aceptar, va a /aceptar-terminos', () => {
      const { el, fixture, ctrl, router } = setup(LoginComponent);
      type(el, '#login-email', 'a@b.co');
      type(el, '#login-password', 'x');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      ctrl.expectOne(`${base}/login`).flush({ access_token: 't', user: { ...user, mustAcceptTerms: true } });
      expect(router.navigate).toHaveBeenCalledWith(['/aceptar-terminos']);
    });

    it('muestra el mensaje del servidor (p. ej. 429) y deja reintentar', () => {
      const { fixture, el, ctrl } = setup(LoginComponent);
      type(el, '#login-email', 'a@b.co');
      type(el, '#login-password', 'x');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      ctrl.expectOne(`${base}/login`).flush({ message: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.' }, { status: 429, statusText: 'Too Many' });
      fixture.detectChanges();
      expect(el.querySelector('.cf-form-alert')!.textContent).toContain('Demasiados intentos');
      expect(el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBeFalse();
    });

    it('el botón de ver contraseña cambia el tipo y anuncia su estado', () => {
      const { fixture, el } = setup(LoginComponent);
      const input = el.querySelector<HTMLInputElement>('#login-password')!;
      const toggle = el.querySelector<HTMLButtonElement>('cf-password-field button')!;
      expect(input.type).toBe('password');
      expect(toggle.getAttribute('aria-label')).toBe('Mostrar contraseña');
      toggle.click();
      fixture.detectChanges();
      expect(input.type).toBe('text');
      expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
    });

    it('tiene enlace a recuperación y a registro', () => {
      const { el } = setup(LoginComponent);
      const hrefs = Array.from(el.querySelectorAll('a')).map(a => a.getAttribute('href'));
      expect(hrefs).toContain('/auth/forgot-password');
      expect(hrefs).toContain('/auth/register');
    });
  });

  describe('RegisterComponent', () => {
    function fill(el: HTMLElement, password = 'clave-segura-1', accept = true) {
      type(el, '#reg-name', 'Ana');
      type(el, '#reg-email', 'a@b.co');
      type(el, '#reg-password', password);
      const box = el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      box.checked = accept;
      box.dispatchEvent(new Event('change'));
    }

    it('exige 8 caracteres y la casilla de términos', () => {
      const { fixture, el, ctrl } = setup(RegisterComponent);
      fill(el, '1234567', false);
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      ctrl.expectNone(`${base}/register`);
      const text = el.textContent!;
      expect(text).toContain('faltan 1');
      expect(text).toContain('Debes aceptar para continuar.');
    });

    it('envía acceptTerms y entra', () => {
      const { fixture, el, ctrl, router } = setup(RegisterComponent);
      fill(el);
      fixture.detectChanges();
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      const req = ctrl.expectOne(`${base}/register`);
      expect(req.request.body.acceptTerms).toBeTrue();
      req.flush({ access_token: 't', user });
      expect(router.navigateByUrl).toHaveBeenCalledWith('/', { replaceUrl: true });
    });

    it('enlaces a términos y privacidad se abren en otra pestaña, sin perder el formulario', () => {
      const { el } = setup(RegisterComponent);
      const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href^="/legal/"]'));
      expect(links.map(a => a.getAttribute('href'))).toEqual(['/legal/terminos', '/legal/privacidad']);
      expect(links.every(a => a.target === '_blank' && a.rel.includes('noopener'))).toBeTrue();
    });

    it('un 409 explica que el correo ya tiene cuenta', () => {
      const { fixture, el, ctrl } = setup(RegisterComponent);
      fill(el);
      fixture.detectChanges();
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      ctrl.expectOne(`${base}/register`).flush({ message: 'El email ya está registrado' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(el.querySelector('.cf-form-alert')!.textContent).toContain('Ese correo ya tiene una cuenta');
    });
  });
});
