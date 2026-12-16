import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { AuthShellComponent } from '../../../shared/auth/auth-shell.component';
import { PasswordFieldComponent } from '../../../shared/auth/password-field.component';
import { IconComponent } from '../../../shared/ui/icon.component';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthShellComponent, PasswordFieldComponent, IconComponent],
  template: `
    <cf-auth-shell aside="brand">
      <div class="cf-auth-head">
        <h1 class="cf-auth-title">Bienvenido de nuevo</h1>
        <p class="cf-auth-lead">Ingresa para revisar tus cuentas, gastos y presupuestos.</p>
      </div>

      <form class="cf-auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (error(); as message) {
          <p class="cf-form-alert" role="alert">{{ message }}</p>
        }

        <div class="cf-field">
          <label class="cf-label" for="login-email">Correo electrónico</label>
          <input
            class="cf-input"
            id="login-email"
            type="email"
            inputmode="email"
            autocomplete="email"
            autocapitalize="none"
            spellcheck="false"
            placeholder="tu@correo.com"
            formControlName="email"
            [attr.aria-invalid]="showEmailError() ? 'true' : null"
            [attr.aria-describedby]="showEmailError() ? 'login-email-error' : null"
          />
          @if (showEmailError()) {
            <span class="cf-field-error" id="login-email-error" role="alert">Escribe un correo válido.</span>
          }
        </div>

        <div class="cf-field">
          <div class="label-row">
            <label class="cf-label" for="login-password">Contraseña</label>
            <a class="cf-link" routerLink="/auth/forgot-password">¿La olvidaste?</a>
          </div>
          <cf-password-field
            inputId="login-password"
            [control]="form.controls.password"
            autocomplete="current-password"
            placeholder="Tu contraseña"
            [invalid]="showPasswordError()"
            [describedBy]="showPasswordError() ? 'login-password-error' : null"
          />
          @if (showPasswordError()) {
            <span class="cf-field-error" id="login-password-error" role="alert">Escribe tu contraseña.</span>
          }
        </div>

        <button type="submit" class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" [disabled]="loading()">
          {{ loading() ? 'Ingresando…' : 'Iniciar sesión' }}
          @if (!loading()) {
            <cf-icon name="arrow-right" [size]="18" [strokeWidth]="2" />
          }
        </button>
      </form>

      <p class="cf-auth-alt">¿No tienes cuenta? <a class="cf-link" routerLink="/auth/register">Regístrate gratis</a></p>
    </cf-auth-shell>
  `,
  styles: `
    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
    }
    .label-row .cf-link {
      font-size: 14px;
      min-height: 24px;
    }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    // Sin mínimo aquí: las cuentas anteriores al rediseño pueden tener contraseñas de 6.
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private readonly submitted = signal(false);

  constructor() {
    inject(Title).setTitle('Iniciar sesión · Control Financiero');
  }

  protected showEmailError(): boolean {
    const c = this.form.controls.email;
    return c.invalid && (c.touched || this.submitted());
  }

  protected showPasswordError(): boolean {
    const c = this.form.controls.password;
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
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: res => this.router.navigate([res.user.mustAcceptTerms ? '/aceptar-terminos' : '/dashboard']),
      error: err => {
        this.error.set(apiErrorMessage(err, 'No pudimos iniciar sesión. Intenta de nuevo.'));
        this.loading.set(false);
      },
    });
  }
}
