import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserPreferences } from '../models';
import { PayConfig, defaultPayConfig, normalizePayConfig, periodCount } from '../utils/periods';

/**
 * Cómo cobra el usuario (mensual o quincenal, y los días) y el sueldo que se precarga en cada
 * periodo. Vive en las preferencias del perfil (`/me/preferences`).
 */
@Injectable({ providedIn: 'root' })
export class PayConfigService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/me/preferences`;

  readonly config = signal<PayConfig>(defaultPayConfig());
  /** Sueldo por defecto de cada periodo (vacío = ninguno). */
  readonly defaultSalaries = signal<number[]>([]);
  /** true cuando la configuración real ya llegó del servidor: antes rige un valor por defecto, que no se debe guardar. */
  readonly loaded = signal(false);

  load(): Observable<UserPreferences> {
    return this.http.get<UserPreferences>(this.url).pipe(tap(prefs => this.adopt(prefs)));
  }

  save(config: PayConfig, defaultSalaries: number[]): Observable<UserPreferences> {
    return this.http
      .patch<UserPreferences>(this.url, {
        payFrequency: config.frequency,
        payDays: config.payDays,
        defaultSalaries,
      })
      .pipe(tap(prefs => this.adopt(prefs)));
  }

  /** Lo que devuelve el servidor manda; datos ausentes o raros caen a mensual, día 1. */
  private adopt(prefs: UserPreferences): void {
    const config = normalizePayConfig({ frequency: prefs.payFrequency, payDays: prefs.payDays });
    this.config.set(config);
    this.loaded.set(true);
    const salaries = Array.isArray(prefs.defaultSalaries) ? prefs.defaultSalaries : [];
    this.defaultSalaries.set(
      salaries.length === periodCount(config) && salaries.every(n => typeof n === 'number' && n > 0) ? salaries : [],
    );
  }
}
