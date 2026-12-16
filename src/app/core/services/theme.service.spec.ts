import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import {
  THEME_APPLIED,
  THEME_PENDING_KEY,
  THEME_STORAGE_KEY,
  ThemeService,
  isThemePreference,
} from './theme.service';

describe('ThemeService', () => {
  const url = `${environment.apiUrl}/me/preferences`;
  let http: HttpTestingController | undefined;
  let applied: string[];

  function create(stored?: string, pending = false): ThemeService {
    if (stored === undefined) localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, stored);
    if (pending) localStorage.setItem(THEME_PENDING_KEY, '1');
    else localStorage.removeItem(THEME_PENDING_KEY);
    applied = [];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: THEME_APPLIED, useValue: (t: string) => applied.push(t) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(ThemeService);
    TestBed.tick(); // ejecuta el effect que aplica data-theme
    return service;
  }

  /** Solo existe en las pruebas que crearon el servicio. */
  const backend = (): HttpTestingController => http!;

  afterEach(() => {
    http?.verify();
    http = undefined;
    localStorage.removeItem(THEME_STORAGE_KEY);
    localStorage.removeItem(THEME_PENDING_KEY);
    document.documentElement.removeAttribute('data-theme');
  });

  it('usa "system" si no hay nada guardado o lo guardado no es válido', () => {
    expect(create().preference()).toBe('system');
    TestBed.resetTestingModule();
    http = undefined;
    expect(create('morado').preference()).toBe('system');
  });

  it('aplica el tema guardado en <html data-theme> y avisa al gancho THEME_APPLIED', () => {
    create('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(applied).toEqual(['dark']);
  });

  it('choose(): aplica al instante, guarda en localStorage y en el perfil', () => {
    const service = create('light');

    service.choose('dark');
    TestBed.tick();

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBe('1');
    const req = backend().expectOne(url);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ themePreference: 'dark' });
    req.flush({ themePreference: 'dark' });
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBeNull();
  });

  it('choose() con el mismo valor no llama al servidor', () => {
    const service = create('dark');
    service.choose('dark');
    backend().expectNone(url);
    expect(service.preference()).toBe('dark');
  });

  it('dos cambios rápidos se guardan en orden, uno detrás del otro', () => {
    const service = create('light');
    service.choose('dark');
    service.choose('system');

    const first = backend().expectOne(url);
    expect(first.request.body).toEqual({ themePreference: 'dark' });
    first.flush({ themePreference: 'dark' });
    // El primero ya no es el actual: la marca de pendiente sigue hasta guardar el último.
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBe('1');

    const second = backend().expectOne(url);
    expect(second.request.body).toEqual({ themePreference: 'system' });
    second.flush({ themePreference: 'system' });
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBeNull();
    expect(service.preference()).toBe('system');
  });

  it('si el servidor falla, el tema elegido se mantiene y queda pendiente', () => {
    const service = create('light');
    service.choose('dark');
    backend().expectOne(url).flush(null, { status: 0, statusText: 'Sin conexión' });
    expect(service.preference()).toBe('dark');
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBe('1');
  });

  it('syncFromServer() con un cambio pendiente lo reintenta en vez de pisarlo', () => {
    const service = create('dark', true);
    service.syncFromServer();
    const req = backend().expectOne(url);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ themePreference: 'dark' });
    req.flush({ themePreference: 'dark' });
    expect(service.preference()).toBe('dark');
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBeNull();
  });

  it('syncFromServer() adopta la preferencia del perfil', () => {
    const service = create('light');
    service.syncFromServer();
    backend().expectOne(url).flush({ themePreference: 'system' });
    expect(service.preference()).toBe('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
  });

  it('syncFromServer() descarta la respuesta si el usuario cambió el tema mientras tanto', () => {
    const service = create('light');
    service.syncFromServer();
    const read = backend().expectOne((r) => r.method === 'GET');
    service.choose('dark');
    read.flush({ themePreference: 'light' });

    expect(service.preference()).toBe('dark');
    backend().expectOne((r) => r.method === 'PATCH').flush({ themePreference: 'dark' });
  });

  it('adopt() acepta solo valores válidos y manda sobre un pendiente (login)', () => {
    const service = create('light', true);
    service.adopt(undefined); // sesión anterior al rediseño
    service.adopt('azul');
    expect(service.preference()).toBe('light');
    service.adopt('dark');
    expect(service.preference()).toBe('dark');
    expect(localStorage.getItem(THEME_PENDING_KEY)).toBeNull();
    backend().expectNone(url); // adoptar no vuelve a guardar en el servidor
  });

  it('isThemePreference distingue valores válidos', () => {
    expect(['light', 'dark', 'system'].every(isThemePreference)).toBeTrue();
    expect([null, '', 'Dark', 1].some(isThemePreference)).toBeFalse();
  });
});
