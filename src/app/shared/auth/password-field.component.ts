import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { IconComponent } from '../ui/icon.component';

/**
 * Campo de contraseña con botón de mostrar/ocultar (§3 Login). El `<label>` lo pone quien lo
 * usa y lo enlaza con `inputId`; los mensajes de error también van fuera, enlazados con
 * `describedBy`.
 */
@Component({
  selector: 'cf-password-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent],
  styles: `
    :host {
      display: block;
    }
    .wrap {
      position: relative;
      display: flex;
    }
    .cf-input {
      flex: 1;
      min-width: 0;
      padding-right: 56px;
    }
    .toggle {
      position: absolute;
      right: 4px;
      top: 50%;
      transform: translateY(-50%);
    }
  `,
  template: `
    <div class="wrap">
      <input
        class="cf-input"
        [id]="inputId()"
        [type]="visible() ? 'text' : 'password'"
        [formControl]="control()"
        [attr.autocomplete]="autocomplete()"
        [attr.placeholder]="placeholder()"
        [attr.aria-describedby]="describedBy()"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        autocapitalize="none"
        spellcheck="false"
      />
      <button
        type="button"
        class="cf-icon-btn toggle"
        [attr.aria-label]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        [attr.aria-pressed]="visible()"
        (click)="visible.set(!visible())"
      >
        <cf-icon [name]="visible() ? 'eye-off' : 'eye'" [size]="20" />
      </button>
    </div>
  `,
})
export class PasswordFieldComponent {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly autocomplete = input<'current-password' | 'new-password'>('current-password');
  readonly placeholder = input<string | null>(null);
  readonly describedBy = input<string | null>(null);
  readonly invalid = input(false);

  protected readonly visible = signal(false);
}
