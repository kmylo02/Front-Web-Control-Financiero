import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ProgressTone = 'auto' | 'mint' | 'warning' | 'danger';

const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

/**
 * Barra de progreso (`role="progressbar"`). `pending` dibuja rayado lo que falta por pagar
 * encima de lo ya hecho (§2.5). Con tono `auto`: 80% → ámbar, 100% → rojo.
 * El estado nunca va solo en color: quien la usa muestra también el texto.
 */
@Component({
  selector: 'cf-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-valuenow]': 'roundedValue()',
    '[attr.aria-valuetext]': 'valueText() || null',
    '[attr.aria-label]': 'label()',
  },
  styles: `
    :host {
      display: flex;
      height: 10px;
      overflow: hidden;
      border-radius: var(--cf-radius-pill);
      background: var(--cf-line);
    }
    .fill {
      height: 100%;
      transition: width 0.4s ease;
    }
    .tone-mint { background: var(--cf-mint); }
    .tone-warning { background: var(--cf-btn-warning-bg); }
    .tone-danger { background: var(--cf-btn-danger-bg); }
    .pending {
      background: repeating-linear-gradient(
        -45deg,
        var(--cf-text-3) 0 4px,
        transparent 4px 8px
      );
      opacity: 0.55;
    }
  `,
  template: `
    <span class="fill" [class]="'tone-' + resolvedTone()" [style.width.%]="done()"></span>
    @if (pendingWidth() > 0) {
      <span class="fill pending" [style.width.%]="pendingWidth()"></span>
    }
  `,
})
export class ProgressBarComponent {
  readonly value = input.required<number>();
  readonly pending = input(0);
  readonly label = input.required<string>();
  readonly valueText = input<string>();
  readonly tone = input<ProgressTone>('mint');

  protected readonly done = computed(() => clamp(this.value()));
  protected readonly roundedValue = computed(() => Math.round(this.done()));
  protected readonly pendingWidth = computed(() => clamp(this.done() + clamp(this.pending())) - this.done());
  protected readonly resolvedTone = computed(() => {
    const t = this.tone();
    if (t !== 'auto') return t;
    const v = this.value() + this.pending();
    return v >= 100 ? 'danger' : v >= 80 ? 'warning' : 'mint';
  });
}
