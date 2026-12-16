import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { LEGAL_LINKS_NEW_TAB } from '../../../shared/legal/legal-links';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { AuthShellComponent } from '../../../shared/auth/auth-shell.component';
import { PasswordFieldComponent } from '../../../shared/auth/password-field.component';
import {
  PASSWORD_MIN_LENGTH,
  passwordStrength,
  passwordTooLong,
} from '../../../shared/auth/password-strength';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthShellComponent, PasswordFieldComponent],
  template: `
    <cf-auth-shell aside="brand">
      <div class="cf-auth-head">
        <h1 class="cf-auth-title">Crear cuenta</h1>
        <p class="cf-auth-lead">Comienza a controlar tus finanzas hoy.</p>
      </div>

      <form class="cf-auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (error(); as message) {
          <p class="cf-form-alert" role="alert">{{ message }}</p>
        }

        <div class="cf-field">
          <label class="cf-label" for="reg-name">Nombre completo</label>
          <input
            class="cf-input"
            id="reg-name"
            type="text"
            autocomplete="name"
            placeholder="Tu nombre"
            formControlName="name"
            [attr.aria-invalid]="show('name') ? 'true' : null"
            [attr.aria-describedby]="show('name') ? 'reg-name-error' : null"
          />
          @if (show('name')) {
            <span class="cf-field-error" id="reg-name-error" role="alert">Escribe tu nombre.</span>
          }
        </div>

        <div class="cf-field">
          <label class="cf-label" for="reg-email">Correo electrónico</label>
          <input
            class="cf-input"
            id="reg-email"
            type="email"
            inputmode="email"
            autocomplete="email"
            autocapitalize="none"
            spellcheck="false"
            placeholder="tu@correo.com"
            formControlName="email"
            [attr.aria-invalid]="show('email') ? 'true' : null"
            [attr.aria-describedby]="show('email') ? 'reg-email-error' : null"
          />
          @if (show('email')) {
            <span class="cf-field-error" id="reg-email-error" role="alert">Escribe un correo válido.</span>
          }
        </div>

        <div class="cf-field">
          <label class="cf-label" for="reg-password">Contraseña</label>
          <cf-password-field
            inputId="reg-password"
            [control]="form.controls.password"
            autocomplete="new-password"
            placeholder="Mínimo 8 caracteres"
            [invalid]="show('password')"
            describedBy="reg-password-hint"
          />
          <div class="cf-meter" [class]="'cf-meter cf-meter--' + strength().level" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <span
            id="reg-password-hint"
            class="hint"
            [class.cf-field-error]="show('password')"
            [attr.role]="show('password') ? 'alert' : null"
          >{{ passwordHint() }}</span>
        </div>

        <div class="cf-field">
          <label class="cf-check">
            <input
              type="checkbox"
              formControlName="acceptTerms"
              [attr.aria-invalid]="show('acceptTerms') ? 'true' : null"
              [attr.aria-describedby]="show('acceptTerms') ? 'reg-terms-error' : null"
            />
            <span>
              Acepto los <a class="cf-link" routerLink="/legal/terminos" [target]="legalTarget" rel="noopener">términos y condiciones</a>
              y la <a class="cf-link" routerLink="/legal/privacidad" [target]="legalTarget" rel="noopener">política de privacidad</a>.
            </span>
          </label>
          @if (show('acceptTerms')) {
            <span class="cf-field-error" id="reg-terms-error" role="alert">Debes aceptar para continuar.</span>
          }
        </div>

        <button type="submit" class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" [disabled]="loading()">
          {{ loading() ? 'Creando cuenta…' : 'Crear cuenta' }}
        </button>
      </form>

      <p class="cf-auth-alt">¿Ya tienes cuenta? <a class="cf-link" routerLink="/auth/login">Inicia sesión</a></p>
    </cf-auth-shell>
  `,
  styles: `
    .hint {
      font-size: 13px;
      color: var(--cf-text-2);
    }
    .hint.cf-field-error {
      color: var(--cf-danger);
    }
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly legalTarget = inject(LEGAL_LINKS_NEW_TAB) ? '_blank' : undefined;

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH), c => (passwordTooLong(c.value) ? { tooLong: true } : null)],
    }),
    acceptTerms: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private readonly submitted = signal(false);

  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected readonly strength = computed(() => passwordStrength(this.password()));
  protected readonly passwordHint = computed(() =>
    this.form.controls.password.hasError('tooLong')
      ? 'La contraseña es demasiado larga (máximo 72 bytes).'
      : this.strength().text,
  );

  constructor() {
    inject(Title).setTitle('Crear cuenta · Control Financiero');
  }

  protected show(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const { name, email, password, acceptTerms } = this.form.getRawValue();
    this.auth.register(name.trim(), email.trim(), password, acceptTerms).subscribe({
      // '/' lleva al resumen en cada app (la web y la app móvil tienen rutas distintas).
      next: () => this.router.navigateByUrl('/', { replaceUrl: true }),
      error: (err: unknown) => {
        this.error.set(
          err instanceof HttpErrorResponse && err.status === 409
            ? 'Ese correo ya tiene una cuenta. Inicia sesión o recupera tu contraseña.'
            : apiErrorMessage(err, 'No pudimos crear la cuenta. Intenta de nuevo.'),
        );
        this.loading.set(false);
      },
    });
  }
}
