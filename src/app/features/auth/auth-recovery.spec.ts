import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './reset-password/reset-password.component';
import { LegalComponent } from '../legal/legal.component';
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
          queryParamMap: of(convertToParamMap(token ? { token } : {})),
          paramMap: of(convertToParamMap({ doc: 'privacidad' })),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(component) as ComponentFixture<T>;
  const router = TestBed.inject(Router);
  spyOn(router, 'navigate').and.resolveTo(true);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, ctrl: TestBed.inject(HttpTestingController), router };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('Pantallas de recuperación y legales', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  describe('ForgotPasswordComponent', () => {
    it('pide el enlace, muestra "Revisa tu correo" y bloquea reenviar 60 s', fakeAsync(() => {
      const { fixture, el, ctrl } = setup(ForgotPasswordComponent);
      type(el, '#fp-email', 'a@b.co');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      ctrl.expectOne(`${base}/forgot-password`).flush({ message: 'ok' });
      fixture.detectChanges();
      tick();
      fixture.detectChanges();

      expect(el.querySelector('h1')!.textContent).toContain('Revisa tu correo');
      expect(el.textContent).toContain('a@b.co');
      const resend = el.querySelectorAll<HTMLButtonElement>('.actions button')[0];
      expect(resend.disabled).toBeTrue();
      expect(resend.textContent).toContain('Reenviar en 60 s');

      tick(60_000);
      fixture.detectChanges();
      expect(resend.disabled).toBeFalse();
      expect(resend.textContent).toContain('Reenviar enlace');
      flush();
    }));

    it('"Usar otro correo" vuelve al formulario vacío', fakeAsync(() => {
      const { fixture, el, ctrl } = setup(ForgotPasswordComponent);
      type(el, '#fp-email', 'a@b.co');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      ctrl.expectOne(`${base}/forgot-password`).flush({ message: 'ok' });
      fixture.detectChanges();
      el.querySelectorAll<HTMLButtonElement>('.actions button')[1].click();
      fixture.detectChanges();
      tick();
      expect(el.querySelector<HTMLInputElement>('#fp-email')!.value).toBe('');
      tick(60_000);
      flush();
    }));

    it('rechaza un correo inválido sin llamar al servidor', () => {
      const { fixture, el, ctrl } = setup(ForgotPasswordComponent);
      type(el, '#fp-email', 'no-es-correo');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      ctrl.expectNone(`${base}/forgot-password`);
      expect(el.querySelector('[role="alert"]')!.textContent).toContain('correo válido');
    });
  });

  describe('ResetPasswordComponent', () => {
    const validateUrl = (r: { url: string }) => r.url === `${base}/reset-password/validate`;

    it('sin token en la URL muestra "Este enlace ya no sirve"', fakeAsync(() => {
      const { fixture, el } = setup(ResetPasswordComponent, null);
      tick();
      fixture.detectChanges();
      expect(el.querySelector('h1')!.textContent).toContain('Este enlace ya no sirve');
    }));

    it('enlace vencido según el servidor', fakeAsync(() => {
      const { fixture, el, ctrl } = setup(ResetPasswordComponent, 'x'.repeat(43));
      ctrl.expectOne(validateUrl).flush({ valid: false });
      tick();
      fixture.detectChanges();
      expect(el.querySelector('h1')!.textContent).toContain('Este enlace ya no sirve');
      expect(el.querySelector('a[href="/auth/forgot-password"]')).not.toBeNull();
    }));

    it('valida coincidencia y mínimo, y al guardar muestra "Contraseña actualizada" y limpia la sesión local', fakeAsync(() => {
      const { fixture, el, ctrl } = setup(ResetPasswordComponent, 'y'.repeat(43));
      const forget = spyOn(TestBed.inject(AuthService), 'forgetSession').and.callThrough();
      ctrl.expectOne(validateUrl).flush({ valid: true });
      tick();
      fixture.detectChanges();

      type(el, '#rp-1', 'clave-nueva-99');
      type(el, '#rp-2', 'otra-distinta-1');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      fixture.detectChanges();
      ctrl.expectNone(`${base}/reset-password`);
      expect(el.textContent).toContain('Las contraseñas no coinciden.');

      type(el, '#rp-2', 'clave-nueva-99');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      const req = ctrl.expectOne(`${base}/reset-password`);
      expect(req.request.body).toEqual({ token: 'y'.repeat(43), password: 'clave-nueva-99' });
      req.flush({ message: 'ok' });
      tick();
      fixture.detectChanges();

      expect(el.querySelector('h1')!.textContent).toContain('Contraseña actualizada');
      expect(forget).toHaveBeenCalled();
    }));

    it('si el servidor dice 400 al guardar, el enlace venció entre tanto', fakeAsync(() => {
      const { fixture, el, ctrl } = setup(ResetPasswordComponent, 'z'.repeat(43));
      ctrl.expectOne(validateUrl).flush({ valid: true });
      tick();
      fixture.detectChanges();
      type(el, '#rp-1', 'clave-nueva-99');
      type(el, '#rp-2', 'clave-nueva-99');
      el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      ctrl.expectOne(`${base}/reset-password`).flush({ message: 'Este enlace ya no sirve.' }, { status: 400, statusText: 'Bad Request' });
      tick();
      fixture.detectChanges();
      expect(el.querySelector('h1')!.textContent).toContain('Este enlace ya no sirve');
    }));
  });

  describe('LegalComponent', () => {
    it('muestra la política de privacidad según la ruta, el aviso de borrador y las pestañas', () => {
      const { el } = setup(LegalComponent);
      expect(el.querySelector('.doc-title')!.textContent).toContain('Política de privacidad');
      expect(el.querySelector('[role="note"]')!.textContent).toContain('Borrador para revisión legal');
      expect(el.querySelectorAll('nav a').length).toBe(2);
      expect(el.querySelector('nav a[aria-current="page"]')!.textContent).toContain('Política de privacidad');
      expect(document.title).toContain('Política de privacidad');
    });
  });
});
