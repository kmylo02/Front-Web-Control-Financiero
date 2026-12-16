import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

/** Tarjeta KPI (§2.5). `raised` = tarjeta destacada oscura. El valor ya viene formateado. */
@Component({
  selector: 'cf-kpi-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cf-kpi', '[class.cf-kpi--raised]': 'raised()' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
      padding: 18px 20px;
      border-radius: var(--cf-radius-card);
      background: var(--cf-surface);
      color: var(--cf-text);
    }
    :host(.cf-kpi--raised) {
      background: var(--cf-surface-raised);
      color: var(--cf-on-raised);
    }
    .cf-kpi__label {
      font-size: 14px;
      color: var(--cf-text-2);
    }
    .cf-kpi__value {
      font-family: var(--cf-font-display);
      font-weight: 700;
      font-size: clamp(24px, 3vw, 30px);
      line-height: 1.15;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .cf-kpi__hint {
      font-size: 13px;
      color: var(--cf-text-3);
    }
    :host(.cf-kpi--raised) .cf-kpi__label,
    :host(.cf-kpi--raised) .cf-kpi__hint {
      color: var(--cf-on-raised-2);
    }
    .tone-positive { color: var(--cf-positive); }
    .tone-danger { color: var(--cf-danger); }
    :host(.cf-kpi--raised) .tone-positive { color: var(--cf-mint); }
    :host(.cf-kpi--raised) .tone-danger { color: var(--cf-danger-on-raised); }
  `,
  template: `
    <span class="cf-kpi__label">{{ label() }}</span>
    <span class="cf-kpi__value" [class]="'tone-' + tone()">{{ value() }}</span>
    @if (hint()) {
      <span class="cf-kpi__hint">{{ hint() }}</span>
    }
    <ng-content />
  `,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input<string>();
  readonly tone = input<'default' | 'positive' | 'danger'>('default');
  readonly raised = input(false, { transform: booleanAttribute });
}
