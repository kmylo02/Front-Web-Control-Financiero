import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../ui/icon.component';

/**
 * Marco de las pantallas sin sesión (login, registro, recuperación, legales).
 * Escritorio: formulario a la izquierda y panel de marca a la derecha.
 * Móvil (< 768px): encabezado oscuro con la marca y el formulario como tarjeta encima (§7).
 *
 * Contenido: el formulario va en el slot por defecto.
 */
@Component({
  selector: 'cf-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  styleUrl: './auth-shell.component.scss',
  template: `
    <div class="shell" [class.shell--wide]="wide()">
      <main class="shell__main" id="contenido" tabindex="-1">
        <div class="shell__top">
          <a class="brand" routerLink="/auth/login" aria-label="Control Financiero, ir a iniciar sesión">
            <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
              <rect class="brand__mark" width="40" height="40" rx="11" />
              <rect class="brand__bar" x="10" y="22" width="5" height="8" rx="1.5" />
              <rect class="brand__bar" x="17.5" y="16" width="5" height="14" rx="1.5" />
              <rect class="brand__bar brand__bar--accent" x="25" y="10" width="5" height="20" rx="1.5" />
            </svg>
            <span class="brand__name">Control Financiero</span>
          </a>
          @if (backLink(); as link) {
            <a class="back" [routerLink]="link">
              <cf-icon name="chevron-left" [size]="16" [strokeWidth]="2" />
              {{ backLabel() }}
            </a>
          }
        </div>

        <div class="shell__card">
          <ng-content />
        </div>

        <div class="shell__foot">
          <span>© Control Financiero</span>
          <span class="shell__secure">
            <cf-icon name="lock" [size]="14" [strokeWidth]="2" />
            Conexión cifrada
          </span>
        </div>
      </main>

      <aside class="shell__aside" aria-hidden="true">
        @if (aside() === 'brand') {
          <div class="aside__copy">
            <span class="aside__tag">Finanzas personales</span>
            <h2>Tu dinero, claro y en orden.</h2>
            <p>
              Registra ingresos y gastos, define presupuestos por categoría y entiende a dónde va cada peso.
            </p>
          </div>
          <div class="aside__card">
            <div class="aside__card-head">
              <span>Ingresos vs. gastos</span>
              <span class="aside__chip">Ejemplo</span>
            </div>
            <div class="aside__bars">
              @for (b of bars; track $index) {
                <div class="aside__pair">
                  <span class="aside__bar aside__bar--in" [style.height.%]="b[0]"></span>
                  <span class="aside__bar aside__bar--out" [style.height.%]="b[1]"></span>
                </div>
              }
            </div>
          </div>
        } @else {
          <div class="aside__copy aside__copy--center">
            <span class="aside__icon"><cf-icon name="lock" [size]="32" [strokeWidth]="1.8" /></span>
            <h2>Tu información sigue a salvo.</h2>
            <p>
              Nunca guardamos tu contraseña en claro y el enlace que te enviamos sirve una sola vez y vence en 30 minutos.
            </p>
          </div>
        }
      </aside>
    </div>
  `,
})
export class AuthShellComponent {
  /** Panel derecho: `brand` (login y registro) o `security` (recuperación). */
  readonly aside = input<'brand' | 'security'>('brand');
  /** Enlace superior para volver (p. ej. "Volver a iniciar sesión"). */
  readonly backLink = input<string | null>(null);
  readonly backLabel = input('Volver a iniciar sesión');
  /** Contenido ancho (textos legales) en lugar de un formulario de 420px. */
  readonly wide = input(false);

  protected readonly bars: ReadonlyArray<readonly [number, number]> = [
    [62, 44],
    [70, 52],
    [58, 60],
    [82, 48],
    [76, 55],
    [90, 50],
  ];
}
