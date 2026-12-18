import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  inject,
  input,
  model,
  computed,
} from '@angular/core';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  /** Contador opcional, p. ej. "Activas 12". */
  count?: number;
}

/**
 * Pestañas segmentadas (`role="tablist"`). Flechas, Inicio y Fin mueven y seleccionan;
 * solo la pestaña activa entra en el orden de Tab (roving tabindex).
 */
@Component({
  selector: 'cf-segmented',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'tablist',
    '[attr.aria-label]': 'label()',
    '[class.cf-seg--block]': 'block()',
    '(keydown)': 'onKeydown($event)',
  },
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
      gap: 4px;
      padding: 4px;
      border-radius: var(--cf-radius-control);
      background: var(--cf-segment-bg);
      overflow-x: auto;
      scrollbar-width: none;
    }
    :host(.cf-seg--block) {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      width: 100%;
    }
    button {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: var(--cf-tap);
      padding: 0 14px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      color: var(--cf-text-2);
      font-size: 14px;
      font-weight: 600;
      white-space: nowrap;
    }
    button[aria-selected='true'] {
      background: var(--cf-segment-on);
      color: var(--cf-text);
      box-shadow: var(--cf-shadow-segment);
    }
    .count {
      font-variant-numeric: tabular-nums;
      color: var(--cf-text-3);
    }
  `,
  template: `
    @for (opt of options(); track opt.value) {
      <button
        type="button"
        role="tab"
        [attr.aria-selected]="opt.value === value()"
        [attr.aria-controls]="controls() || null"
        [tabIndex]="opt.value === focusable() ? 0 : -1"
        (click)="select(opt.value)"
      >
        {{ opt.label }}
        @if (opt.count !== undefined) {
          <span class="count">{{ opt.count }}</span>
        }
      </button>
    }
  `,
})
export class SegmentedComponent<T extends string = string> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly options = input.required<readonly SegmentOption<T>[]>();
  readonly value = model.required<T>();
  readonly label = input.required<string>();
  /** id del panel que controlan las pestañas. */
  readonly controls = input<string>();
  /** Ocupa todo el ancho con columnas iguales. */
  readonly block = input(false, { transform: booleanAttribute });

  /** Pestaña que entra en el orden de Tab: la seleccionada o, si no coincide ninguna, la primera. */
  protected readonly focusable = computed(() => {
    const opts = this.options();
    return opts.some((o) => o.value === this.value()) ? this.value() : opts[0]?.value;
  });

  protected select(value: T): void {
    this.value.set(value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const opts = this.options();
    if (opts.length === 0) return;
    const current = Math.max(0, opts.findIndex((o) => o.value === this.value()));
    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % opts.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + opts.length) % opts.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = opts.length - 1;
    else return;
    event.preventDefault();
    this.select(opts[next].value);
    this.host.nativeElement.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
}
