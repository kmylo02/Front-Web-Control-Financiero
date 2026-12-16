import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    localStorage.setItem('access_token', 'jwt-de-prueba');
    localStorage.setItem('user', '{}');
  });

  afterEach(() => {
    ctrl.verify();
    localStorage.clear();
  });

  it('manda el token a nuestra API', () => {
    http.get(`${environment.apiUrl}/expenses`).subscribe();
    const req = ctrl.expectOne(`${environment.apiUrl}/expenses`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-de-prueba');
    req.flush([]);
  });

  it('NO manda el token a un tercero (B7)', () => {
    http.get('https://api.tercero.example/tasas').subscribe();
    const req = ctrl.expectOne('https://api.tercero.example/tasas');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('un 401 de la API cierra la sesión y lleva al login', () => {
    http.get(`${environment.apiUrl}/expenses`).subscribe({ error: () => undefined });
    ctrl.expectOne(`${environment.apiUrl}/expenses`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('un 401 al iniciar sesión (credenciales malas) no borra nada ni redirige', () => {
    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe({ error: () => undefined });
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('access_token')).toBe('jwt-de-prueba');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('un 401 de un tercero no cierra la sesión', () => {
    http.get('https://api.tercero.example/x').subscribe({ error: () => undefined });
    ctrl.expectOne('https://api.tercero.example/x').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('access_token')).toBe('jwt-de-prueba');
  });
});
