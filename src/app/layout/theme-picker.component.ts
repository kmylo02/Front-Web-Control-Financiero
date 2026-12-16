import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemePreference } from '../core/models';
import { ThemeService } from '../core/services/theme.service';

let nextId = 0;

/**
 * Selector de tema Claro / Oscuro / Sistema. Son radios nativos (las flechas cambian
 * la opción sin código extra) con aspecto de control segmentado.
 */
@Component({
  selector: 'cf-theme-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    fieldset {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
      border: 0;
    }
    legend {
      padding: 0;
      margin-bottom: 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--cf-text-2);
    }
    .options {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 4px;
      padding: 4px;
      border-radius: var(--cf-radius-control);
      background: var(--cf-segment-bg);
    }
    label {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: var(--cf-tap);
      border-radius: 9px;
      font-size: 14px;
      font-weight: 600;
      color: var(--cf-text-2);
      cursor: pointer;
    }
    input {
      position: absolute;
      inset: 0;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
    label:has(input:checked) {
      background: var(--cf-segment-on);
      color: var(--cf-text);
      box-shadow: var(--cf-shadow-segment);
    }
    label:has(input:focus-visible) {
      outline: 3px solid var(--cf-focus);
      outline-offset: 2px;
    }
  `,
  template: `
    <fieldset>
      <legend>Tema</legend>
      <div class="options">
        @for (opt of options; track opt.value) {
          <label>
            <input
              type="radio"
              [name]="name"
              [value]="opt.value"
              [checked]="theme.preference() === opt.value"
              (change)="theme.choose(opt.value)"
            />
            {{ opt.label }}
          </label>
        }
      </div>
    </fieldset>
  `,
})
export class ThemePickerComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly name = `cf-theme-${++nextId}`;
  protected readonly options: readonly { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Oscuro' },
    { value: 'system', label: 'Sistema' },
  ];
}
