import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, computed, effect, inject, signal } from '@angular/core';
import { Subject, catchError, concatMap, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { THEME_PREFERENCES, ThemePreference, UserPreferences } from '../models';

/** Misma clave que lee el script de index.html antes del primer pintado. */
export const THEME_STORAGE_KEY = 'cf-theme';
/** Marca un cambio de tema que aún no se pudo guardar en el perfil (p. ej. sin conexión). */
export const THEME_PENDING_KEY = 'cf-theme-pending';

/**
 * Gancho opcional que se ejecuta cada vez que se aplica un tema. La app móvil lo usa
 * para ajustar la barra de estado nativa; la web no lo necesita.
 */
export const THEME_APPLIED = new InjectionToken<(theme: 'light' | 'dark') => void>('THEME_APPLIED');

const THEME_COLOR = { light: '#EEF0EA', dark: '#0B1512' } as const;

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento disponible (modo privado): el tema dura lo que dure la sesión.
  }
}

function readStored(): ThemePreference {
  const stored = storageGet(THEME_STORAGE_KEY);
  return isThemePreference(stored) ? stored : 'system';
}

/**
 * Tema Claro / Oscuro / Sistema (§1). La preferencia vive en el perfil del usuario
 * (`/me/preferences`) y se copia en localStorage para aplicarla sin parpadeo al cargar.
 *
 * Este archivo es la fuente de verdad también para la app móvil (`npm run sync:web`).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly http = inject(HttpClient);
  private readonly doc = inject(DOCUMENT);
  private readonly onApplied = inject(THEME_APPLIED, { optional: true });
  private readonly url = `${environment.apiUrl}/me/preferences`;
  private readonly media = this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media?.matches ?? false);

  /** Guardados en cola: dos cambios rápidos llegan al servidor en el orden en que se hicieron. */
  private readonly saves = new Subject<ThemePreference>();
  /** Sube con cada cambio local; una lectura del servidor lanzada antes se descarta. */
  private localVersion = 0;

  readonly preference = signal<ThemePreference>(readStored());
  readonly resolved = computed<'light' | 'dark'>(() => {
    const pref = this.preference();
    if (pref === 'system') return this.systemDark() ? 'dark' : 'light';
    return pref;
  });

  constructor() {
    this.media?.addEventListener('change', (e) => this.systemDark.set(e.matches));
    effect(() => this.apply(this.resolved()));
    this.saves
      .pipe(
        concatMap((pref) =>
          this.http.patch<UserPreferences>(this.url, { themePreference: pref }).pipe(
            map(() => pref),
            // Si falla, la marca de pendiente queda puesta y se reintenta al sincronizar.
            catchError(() => of(null)),
          ),
        ),
      )
      .subscribe((saved) => {
        if (saved !== null && saved === this.preference()) storageSet(THEME_PENDING_KEY, null);
      });
  }

  /** Elección del usuario: se aplica al instante y se guarda en su perfil. */
  choose(pref: ThemePreference): void {
    if (pref === this.preference()) return;
    this.localVersion++;
    this.setLocal(pref);
    storageSet(THEME_PENDING_KEY, '1');
    this.saves.next(pref);
  }

  /** Preferencia que llega del servidor con el login o el registro: manda sobre lo local. */
  adopt(pref: unknown): void {
    if (!isThemePreference(pref)) return;
    this.localVersion++;
    storageSet(THEME_PENDING_KEY, null);
    this.setLocal(pref);
  }

  /**
   * Alinea el tema con el perfil (p. ej. si se cambió en otro equipo). Si hay un cambio
   * local sin guardar, se reintenta guardarlo en vez de pisarlo con el valor del servidor.
   */
  syncFromServer(): void {
    if (storageGet(THEME_PENDING_KEY)) {
      this.saves.next(this.preference());
      return;
    }
    const startedAt = this.localVersion;
    this.http.get<UserPreferences>(this.url).subscribe({
      next: (res) => {
        // El usuario cambió el tema mientras llegaba la respuesta: gana su elección.
        if (startedAt === this.localVersion && isThemePreference(res.themePreference)) {
          this.setLocal(res.themePreference);
        }
      },
      // Sin conexión: se queda el tema local, no hace falta avisar.
      error: () => undefined,
    });
  }

  private setLocal(pref: ThemePreference): void {
    this.preference.set(pref);
    storageSet(THEME_STORAGE_KEY, pref);
  }

  private apply(theme: 'light' | 'dark'): void {
    this.doc.documentElement.setAttribute('data-theme', theme);
    this.doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
    this.onApplied?.(theme);
  }
}
