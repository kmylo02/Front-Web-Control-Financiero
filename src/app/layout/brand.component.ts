import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Logo + nombre único "Control Financiero" (§9.5: antes convivían "ControlFin" y este). */
@Component({
  selector: 'cf-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  styles: `
    :host {
      flex: none;
      display: flex;
    }
    a {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: var(--cf-tap);
      border-radius: 10px;
      color: var(--cf-on-raised);
      text-decoration: none;
    }
    span {
      font-family: var(--cf-font-display);
      font-weight: 700;
      font-size: 17px;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }
    .mark {
      fill: var(--cf-on-raised);
    }
    .bar {
      fill: var(--cf-surface-raised);
    }
    .bar--accent {
      fill: var(--cf-mint);
    }
  `,
  template: `
    <a routerLink="/dashboard" aria-label="Control Financiero, ir al resumen">
      <svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect class="mark" width="40" height="40" rx="11" />
        <rect class="bar" x="10" y="22" width="5" height="8" rx="1.5" />
        <rect class="bar" x="17.5" y="16" width="5" height="14" rx="1.5" />
        <rect class="bar--accent" x="25" y="10" width="5" height="20" rx="1.5" />
      </svg>
      <span>Control Financiero</span>
    </a>
  `,
})
export class BrandComponent {}
