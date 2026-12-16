import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, IconName } from './icon.component';

/** Estado vacío (§2.5). La acción (p. ej. "Agregar gasto") se proyecta como contenido. */
@Component({
  selector: 'cf-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 28px 20px;
      border-radius: 14px;
      background: var(--cf-surface-muted);
      text-align: center;
    }
    .icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      margin-bottom: 4px;
      border-radius: 14px;
      background: var(--cf-surface);
      color: var(--cf-text-2);
    }
    h3 {
      font-size: 18px;
    }
    p {
      max-width: 42ch;
      font-size: 14px;
      color: var(--cf-text-3);
    }
    .actions:not(:empty) {
      margin-top: 8px;
    }
  `,
  template: `
    @if (icon(); as name) {
      <span class="icon"><cf-icon [name]="name" [size]="24" /></span>
    }
    <h3>{{ heading() }}</h3>
    @if (text()) {
      <p>{{ text() }}</p>
    }
    <div class="actions"><ng-content /></div>
  `,
})
export class EmptyStateComponent {
  readonly heading = input.required<string>();
  readonly text = input<string>();
  readonly icon = input<IconName | null>('inbox');
}
