import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { AuthShellComponent } from '../../../shared/auth/auth-shell.component';
import { AuthStepsComponent } from '../../../shared/auth/auth-steps.component';
import { PasswordFieldComponent } from '../../../shared/auth/password-field.component';
import {
  PASSWORD_MIN_LENGTH,
  passwordStrength,
  passwordTooLong,
} from '../../../shared/auth/password-strength';
import { IconComponent } from '../../../shared/ui/icon.component';

type Step = 'checking' | 'form' | 'expired' | 'done';

@Component({
  selector: 'app-reset-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthShellComponent, AuthStepsComponent, PasswordFieldComponent, IconComponent],
  template: `
    <cf-auth-shell aside="security" backLink="/auth/login">
      <cf-auth-steps [current]="step() === 'done' ? 4 : 3" />

      @switch (step()) {
        @case ('checking') {
          <p class="cf-auth-lead" role="status">Comprobando el enlace…</p>
        }

        @case ('form') {
          <form class="cf-auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="cf-auth-head">
              <h1 #heading class="cf-auth-title" tabindex="-1">Crea una contraseña nueva</h1>
              <p class="cf-auth-lead">Usa una que no uses en otros sitios.</p>
            </div>

            @if (error(); as message) {
              <p class="cf-form-alert" role="alert">{{ message }}</p>
            }

            <div class="cf-field">
              <label class="cf-label" for="rp-1">Contraseña nueva</label>
              <cf-password-field
                inputId="rp-1"
                [control]="form.controls.password"
                autocomplete="new-password"
                placeholder="Mínimo 8 caracteres"
                [invalid]="showPasswordError()"
                describedBy="rp-1-hint"
              />
              <div [class]="'cf-meter cf-meter--' + strength().level" aria-hidden="true">
                <span></span><span></span><span></span>
              </div>
              <span
                id="rp-1-hint"
                class="hint"
                [class.cf-field-error]="showPasswordError()"
                [attr.role]="showPasswordError() ? 'alert' : null"
              >{{ passwordHint() }}</span>
            </div>

            <div class="cf-field">
              <label class="cf-label" for="rp-2">Confirma la contraseña</label>
              <cf-password-field
                inputId="rp-2"
                [control]="form.controls.confirm"
                autocomplete="new-password"
                placeholder="Escríbela de nuevo"
                [invalid]="showMismatch()"
                [describedBy]="showMismatch() ? 'rp-2-error' : null"
              />
              @if (showMismatch()) {
                <span class="cf-field-error" id="rp-2-error" role="alert">Las contraseñas no coinciden.</span>
              }
            </div>

            <button type="submit" class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" [disabled]="saving()">
              {{ saving() ? 'Guardando…' : 'Guardar contraseña' }}
            </button>
          </form>
        }

        @case ('expired') {
          <div class="cf-auth-form">
            <span class="cf-status-icon cf-status-icon--warning"><cf-icon name="clock" [size]="28" /></span>
            <div class="cf-auth-head">
              <h1 #heading class="cf-auth-title" tabindex="-1">Este enlace ya no sirve</h1>
              <p class="cf-auth-lead">
                Venció o ya se usó. Pide uno nuevo; por seguridad solo vale el último que enviamos.
              </p>
            </div>
            <a class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" routerLink="/auth/forgot-password">
              Pedir un enlace nuevo
            </a>
          </div>
        }

        @case ('done') {
          <div class="cf-auth-form">
            <span class="cf-status-icon"><cf-icon name="check" [size]="28" [strokeWidth]="2.2" /></span>
            <div class="cf-auth-head">
              <h1 #heading class="cf-auth-title" tabindex="-1">Contraseña actualizada</h1>
              <p class="cf-auth-lead">
                Ya puedes entrar con tu contraseña nueva. Por seguridad cerramos la sesión en tus otros
                dispositivos, desactivamos el acceso con huella y te enviamos un correo de aviso.
              </p>
            </div>
            <a class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" routerLink="/auth/login">Iniciar sesión</a>
          </div>
        }
      }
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
export class ResetPasswordComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly step = signal<Step>('checking');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private readonly submitted = signal(false);
  private token = '';

  protected readonly form = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH), c => (passwordTooLong(c.value) ? { tooLong: true } : null)],
    }),
    confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  private readonly confirm = toSignal(this.form.controls.confirm.valueChanges, { initialValue: '' });
  protected readonly strength = computed(() => passwordStrength(this.password()));
  protected readonly passwordHint = computed(() =>
    this.form.controls.password.hasError('tooLong')
      ? 'La contraseña es demasiado larga (máximo 72 bytes).'
      : this.strength().text,
  );

  constructor() {
    inject(Title).setTitle('Nueva contraseña · Control Financiero');
  }

  ngOnInit(): void {
    // Si llega otro enlace con la pantalla ya abierta (deep link en el móvil), Angular reutiliza
    // el componente y solo cambia el query: se vuelve a leer el token.
    let first = true;
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const token = params.get('token') ?? '';
      if (!first && !token) return; // la barra se limpió a mano: no es un enlace nuevo
      first = false;
      this.start(token);
    });
  }

  private start(token: string): void {
    this.token = token;
    this.step.set('checking');
    this.form.reset();
    // El token va en la URL: se quita de la barra y del historial en cuanto se lee.
    if (this.token) history.replaceState(history.state, '', location.pathname);
    if (!this.token) return this.show('expired');
    this.auth.validateResetToken(this.token).subscribe({
      next: ({ valid }) => this.show(valid ? 'form' : 'expired'),
      // Sin red no sabemos si sirve: se deja intentar y el envío dirá la verdad.
      error: () => this.show('form'),
    });
  }

  protected showPasswordError(): boolean {
    const c = this.form.controls.password;
    return c.invalid && (c.touched || this.submitted());
  }

  protected showMismatch(): boolean {
    const c = this.form.controls.confirm;
    return (c.touched || this.submitted()) && this.confirm() !== this.password();
  }

  protected submit(): void {
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid || this.confirm() !== this.password()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.auth.resetPassword(this.token, this.form.controls.password.value).subscribe({
      next: () => {
        this.saving.set(false);
        // La sesión de este navegador (si la había) ya no vale: se limpia para no rebotar al login.
        this.auth.forgetSession();
        this.show('done');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        if (err instanceof HttpErrorResponse && err.status === 400 && !Array.isArray(err.error?.message)) {
          this.show('expired');
        } else {
          this.error.set(apiErrorMessage(err, 'No pudimos guardar la contraseña. Intenta de nuevo.'));
        }
      },
    });
  }

  private show(step: Step): void {
    this.step.set(step);
    setTimeout(() => this.heading()?.nativeElement.focus());
  }
}
