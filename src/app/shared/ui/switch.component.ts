import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';

/** Interruptor (`role="switch"`, §8). Necesita `label` porque no tiene texto visible. */
@Component({
  selector: 'cf-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 52px;
      height: var(--cf-tap);
      padding: 0;
      border: 0;
      background: transparent;
    }
    .track {
      display: flex;
      width: 46px;
      height: 28px;
      padding: 3px;
      border-radius: var(--cf-radius-pill);
      background: var(--cf-switch-off);
      transition: background-color 0.15s ease;
    }
    .thumb {
      width: 22px;
      height: 22px;
      border-radius: var(--cf-radius-pill);
      background: var(--cf-switch-thumb);
      box-shadow: var(--cf-shadow-thumb);
      transition: transform 0.15s ease;
    }
    button[aria-checked='true'] .track {
      background: var(--cf-switch-on);
    }
    button[aria-checked='true'] .thumb {
      transform: translateX(18px);
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `,
  template: `
    <button
      type="button"
      role="switch"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="label()"
      [disabled]="disabled()"
      (click)="changed.emit(!checked())"
    >
      <span class="track"><span class="thumb"></span></span>
    </button>
  `,
})
export class SwitchComponent {
  /** Controlado: no cambia solo; quien lo usa actualiza `checked` cuando el cambio se confirma. */
  readonly checked = input.required<boolean>();
  readonly changed = output<boolean>();
  readonly label = input.required<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
}
