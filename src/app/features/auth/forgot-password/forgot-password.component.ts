import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { AuthShellComponent } from '../../../shared/auth/auth-shell.component';
import { AuthStepsComponent } from '../../../shared/auth/auth-steps.component';
import { IconComponent } from '../../../shared/ui/icon.component';

/** Segundos que se bloquea el botón "Reenviar" (§5.1). */
const RESEND_SECONDS = 60;

@Component({
  selector: 'app-forgot-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, AuthShellComponent, AuthStepsComponent, IconComponent],
  template: `
    <cf-auth-shell aside="security" backLink="/auth/login">
      <cf-auth-steps [current]="sent() ? 2 : 1" />

      @if (!sent()) {
        <form class="cf-auth-form" (submit)="$event.preventDefault(); submit()" novalidate>
          <div class="cf-auth-head">
            <h1 #heading class="cf-auth-title" tabindex="-1">¿Olvidaste tu contraseña?</h1>
            <p class="cf-auth-lead">
              Escribe el correo con el que te registraste y te enviaremos un enlace para crear una nueva.
            </p>
          </div>

          @if (error(); as message) {
            <p class="cf-form-alert" role="alert">{{ message }}</p>
          }

          <div class="cf-field">
            <label class="cf-label" for="fp-email">Correo electrónico</label>
            <input
              class="cf-input"
              id="fp-email"
              type="email"
              inputmode="email"
              autocomplete="email"
              autocapitalize="none"
              spellcheck="false"
              placeholder="tu@correo.com"
              [formControl]="email"
              [attr.aria-invalid]="showError() ? 'true' : null"
              [attr.aria-describedby]="showError() ? 'fp-email-error' : null"
            />
            @if (showError()) {
              <span class="cf-field-error" id="fp-email-error" role="alert">Escribe un correo válido.</span>
            }
          </div>

          <button type="submit" class="cf-btn cf-btn--primary cf-btn--lg cf-btn--block" [disabled]="sending()">
            {{ sending() ? 'Enviando…' : 'Enviar enlace' }}
          </button>
        </form>
      } @else {
        <div class="cf-auth-form">
          <span class="cf-status-icon"><cf-icon name="mail" [size]="28" /></span>
          <div class="cf-auth-head">
            <h1 #heading class="cf-auth-title" tabindex="-1">Revisa tu correo</h1>
            <p class="cf-auth-lead">
              Si existe una cuenta con <strong class="mail">{{ email.value }}</strong>, te llegará un enlace para
              crear una contraseña nueva. El enlace vence en 30 minutos y solo sirve una vez.
            </p>
          </div>
          <ul class="tips">
            <li>Revisa también la carpeta de spam o promociones.</li>
            <li>Si pides otro enlace, el anterior deja de servir.</li>
          </ul>

          @if (error(); as message) {
            <p class="cf-form-alert" role="alert">{{ message }}</p>
          }

          <div class="actions">
            <button type="button" class="cf-btn cf-btn--secondary" [disabled]="waiting() > 0 || sending()" (click)="resend()">
              @if (waiting() > 0) {
                Reenviar en {{ waiting() }} s
              } @else {
                {{ sending() ? 'Enviando…' : 'Reenviar enlace' }}
              }
            </button>
            <button type="button" class="cf-btn cf-btn--ghost" (click)="useAnother()">Usar otro correo</button>
          </div>
          <!-- Anuncio único para lectores de pantalla: la cuenta regresiva visible no se lee cada segundo. -->
          <span class="cf-sr-only" role="status">{{ announce() }}</span>
        </div>
      }

      <p class="cf-auth-alt">
        ¿Ya la recuerdas? <a class="cf-link" routerLink="/auth/login">Iniciar sesión</a>
      </p>
      <!-- TODO(legal): poner el correo de soporte real (docs §10) cuando lo entregue el dueño. -->
    </cf-auth-shell>
  `,
  styles: `
    .mail {
      color: var(--cf-text);
      word-break: break-all;
    }
    .tips {
      margin: 0;
      padding: 14px 16px 14px 34px;
      background: var(--cf-surface-muted);
      border-radius: var(--cf-radius-control);
      font-size: 14px;
      line-height: 1.5;
      color: var(--cf-text-2);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: space-between;
    }
  `,
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email],
  });
  protected readonly sent = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal('');
  protected readonly waiting = signal(0);
  protected readonly announce = signal('');
  private readonly submitted = signal(false);
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(Title).setTitle('Recuperar contraseña · Control Financiero');
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected showError(): boolean {
    return this.email.invalid && (this.email.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.email.invalid) {
      this.email.markAsTouched();
      return;
    }
    this.send(false);
  }

  protected resend(): void {
    if (this.waiting() === 0) this.send(true);
  }

  private send(isResend: boolean): void {
    this.sending.set(true);
    this.error.set('');
    this.auth.forgotPassword(this.email.value.trim()).subscribe({
      next: () => {
        this.sending.set(false);
        this.sent.set(true);
        this.startCountdown();
        if (isResend) this.announce.set('Enlace reenviado. El anterior dejó de servir.');
        else this.focusHeading();
      },
      error: err => {
        this.sending.set(false);
        this.error.set(apiErrorMessage(err, 'No pudimos enviar el enlace. Intenta de nuevo en unos minutos.'));
      },
    });
  }

  protected useAnother(): void {
    this.sent.set(false);
    this.error.set('');
    this.announce.set('');
    this.email.reset('');
    this.submitted.set(false);
    this.focusHeading();
  }

  private startCountdown(): void {
    clearInterval(this.timer);
    this.waiting.set(RESEND_SECONDS);
    this.timer = setInterval(() => {
      this.waiting.update(n => Math.max(0, n - 1));
      if (this.waiting() === 0) clearInterval(this.timer);
    }, 1000);
  }

  /** Al cambiar de paso el foco pasa al título nuevo, para que se anuncie. */
  private focusHeading(): void {
    setTimeout(() => this.heading()?.nativeElement.focus());
  }
}
