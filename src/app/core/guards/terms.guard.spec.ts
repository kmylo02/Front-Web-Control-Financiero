import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { termsGuard } from './terms.guard';

describe('termsGuard', () => {
  function run(user: { mustAcceptTerms?: boolean } | null) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { currentUser: user } }],
    });
    return TestBed.runInInjectionContext(() => termsGuard({} as never, {} as never));
  }

  it('deja pasar si no hay nada pendiente', () => {
    expect(run({ mustAcceptTerms: false })).toBeTrue();
  });

  it('sesiones guardadas antes del rediseño (sin el campo) pasan', () => {
    expect(run({})).toBeTrue();
  });

  it('lleva a /aceptar-terminos si falta aceptar', () => {
    const result = run({ mustAcceptTerms: true });
    expect(result instanceof UrlTree).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/aceptar-terminos');
  });
});
