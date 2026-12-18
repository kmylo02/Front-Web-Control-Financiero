import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const STEPS = ['Correo', 'Enlace', 'Contraseña', 'Listo'] as const;

/** Indicador de los 4 pasos de la recuperación (§3). El paso actual se dice en texto. */
@Component({
  selector: 'cf-auth-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
    }
    li {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
      color: var(--cf-text-3);
    }
    .bar {
      height: 5px;
      border-radius: 99px;
      background: var(--cf-line);
    }
    .done .bar {
      background: var(--cf-positive);
    }
    .current {
      font-weight: 600;
      color: var(--cf-text);
    }
    .current .bar {
      background: var(--cf-surface-raised);
    }
  `,
  template: `
    <ol aria-label="Pasos para recuperar la contraseña">
      @for (label of steps; track label; let i = $index) {
        <li [class.done]="i + 1 < current()" [class.current]="i + 1 === current()" [attr.aria-current]="i + 1 === current() ? 'step' : null">
          <span class="bar"></span>
          <span>{{ label }}</span>
        </li>
      }
    </ol>
  `,
})
export class AuthStepsComponent {
  /** Paso actual, de 1 a 4. */
  readonly current = input.required<1 | 2 | 3 | 4>();
  protected readonly steps = STEPS;
  protected readonly total = computed(() => STEPS.length);
}
