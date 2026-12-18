import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { LEGAL_LINKS_NEW_TAB } from '../../../shared/legal/legal-links';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { AuthShellComponent } from '../../../shared/auth/auth-shell.component';

/**
 * Se muestra tras iniciar sesión cuando hay una versión de términos y privacidad que la
 * persona aún no aceptó (§5.2): cuentas anteriores al rediseño o texto actualizado.
 */
@Component({
  selector: 'app-accept-terms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthShellComponent],
  template: `
    <cf-auth-shell aside="brand">
      <form class="cf-auth-form" (submit)="$event.preventDefault(); submit()" novalidate>
        <div class="cf-auth-head">
          <h1 class="cf-auth-title">Antes de continuar</h1>
          <p class="cf-auth-lead">
            Actualizamos nuestros términos y la política de privacidad. Léelos y acéptalos para seguir usando
            tu cuenta. Tus datos no cambian.
          </p>
        </div>

        @if (error(); as message) {
          <p class="cf-form-alert" role="alert">{{ message }}</p>
        }

        <div class="cf-field">
          <label class="cf-check">
            <input
              type="checkbox"
              [formControl]="accepted"
              [attr.aria-invalid]="showError() ? 'true' : null"
              [attr.aria-describedby]="showError() ? 'terms-error' : null"
            />
            <span>
              Acepto los <a class="cf-link" routerLink="/legal/terminos" [target]="legalTarget" rel="noopener">términos y condiciones</a>
              y la <a class="cf-link" routerLink="/legal/privacidad" [target]="legalTarget" rel="noopener">política de privacidad</a>.
            </span>
          </label>
          @if (showError()) {
            <span class="cf-field-error" id="terms-error" role="alert">Debes aceptar para continuar.</span>
          }
        </div>

        <button type="submit" class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" [disabled]="saving()">
          {{ saving() ? 'Guardando…' : 'Aceptar y continuar' }}
        </button>
        <button type="button" class="cf-btn cf-btn--ghost cf-btn--block" (click)="auth.logout()">Cerrar sesión</button>
      </form>
    </cf-auth-shell>
  `,
})
export class AcceptTermsComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly legalTarget = inject(LEGAL_LINKS_NEW_TAB) ? '_blank' : undefined;

  protected readonly accepted = new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] });
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private readonly submitted = signal(false);

  constructor() {
    inject(Title).setTitle('Aceptar términos · Control Financiero');
  }

  protected showError(): boolean {
    return this.accepted.invalid && (this.accepted.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.accepted.invalid) {
      this.accepted.markAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.auth.acceptTerms().subscribe({
      next: () => this.router.navigateByUrl('/', { replaceUrl: true }),
      error: err => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(err, 'No pudimos guardar tu aceptación. Intenta de nuevo.'));
      },
    });
  }
}
