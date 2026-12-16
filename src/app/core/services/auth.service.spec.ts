import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

describe('AuthService (recuperación y términos)', () => {
  let service: AuthService;
  let ctrl: HttpTestingController;
  const base = `${environment.apiUrl}/auth`;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
      ],
    });
    service = TestBed.inject(AuthService);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    ctrl.verify();
    localStorage.clear();
  });

  it('register envía la aceptación de términos', () => {
    service.register('Ana', 'a@b.co', 'clave-segura', true).subscribe();
    const req = ctrl.expectOne(`${base}/register`);
    expect(req.request.body).toEqual({ name: 'Ana', email: 'a@b.co', password: 'clave-segura', acceptTerms: true });
    req.flush({ access_token: 't', user: { id: '1', name: 'Ana', email: 'a@b.co', currency: 'COP', themePreference: 'light' } });
    expect(localStorage.getItem('access_token')).toBe('t');
  });

  it('forgotPassword, validateResetToken y resetPassword usan los endpoints del backend', () => {
    service.forgotPassword('a@b.co').subscribe();
    expect(ctrl.expectOne(`${base}/forgot-password`).request.body).toEqual({ email: 'a@b.co' });

    service.validateResetToken('tok').subscribe(r => expect(r.valid).toBeTrue());
    const validate = ctrl.expectOne(r => r.url === `${base}/reset-password/validate`);
    expect(validate.request.params.get('token')).toBe('tok');
    validate.flush({ valid: true });

    service.resetPassword('tok', 'clave-nueva-1').subscribe();
    expect(ctrl.expectOne(`${base}/reset-password`).request.body).toEqual({ token: 'tok', password: 'clave-nueva-1' });
  });

  it('acceptTerms actualiza el usuario guardado', () => {
    localStorage.setItem('user', JSON.stringify({ id: '1', mustAcceptTerms: true }));
    service.acceptTerms().subscribe();
    ctrl.expectOne(`${base}/accept-terms`).flush({ id: '1', mustAcceptTerms: false });
    expect(service.currentUser?.mustAcceptTerms).toBeFalse();
    expect(JSON.parse(localStorage.getItem('user')!).mustAcceptTerms).toBeFalse();
  });

  it('forgetSession limpia sin navegar', () => {
    localStorage.setItem('access_token', 't');
    localStorage.setItem('user', '{"id":"1"}');
    service.forgetSession();
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(service.currentUser).toBeNull();
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
  });
});
