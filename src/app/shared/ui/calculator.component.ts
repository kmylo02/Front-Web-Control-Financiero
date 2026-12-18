import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  CALC_INITIAL,
  CalcKey,
  copyValue,
  displayText,
  formatNumber,
  keyFromKeyboard,
  pressKey,
  previewText,
  resultText,
} from '../../core/utils/calculator';
import { IconComponent } from './icon.component';

type KeyKind = 'num' | 'fn' | 'op' | 'eq';
interface KeyDef {
  key: CalcKey;
  text: string;
  label: string;
  kind: KeyKind;
}

const KEYS: readonly KeyDef[] = [
  { key: 'C', text: 'C', label: 'Borrar todo', kind: 'fn' },
  { key: 'del', text: '⌫', label: 'Borrar último', kind: 'fn' },
  { key: '%', text: '%', label: 'Porcentaje', kind: 'fn' },
  { key: '/', text: '÷', label: 'Dividir', kind: 'op' },
  { key: '7', text: '7', label: '7', kind: 'num' },
  { key: '8', text: '8', label: '8', kind: 'num' },
  { key: '9', text: '9', label: '9', kind: 'num' },
  { key: '*', text: '×', label: 'Multiplicar', kind: 'op' },
  { key: '4', text: '4', label: '4', kind: 'num' },
  { key: '5', text: '5', label: '5', kind: 'num' },
  { key: '6', text: '6', label: '6', kind: 'num' },
  { key: '-', text: '−', label: 'Restar', kind: 'op' },
  { key: '1', text: '1', label: '1', kind: 'num' },
  { key: '2', text: '2', label: '2', kind: 'num' },
  { key: '3', text: '3', label: '3', kind: 'num' },
  { key: '+', text: '+', label: 'Sumar', kind: 'op' },
  { key: '000', text: '000', label: 'Tres ceros', kind: 'num' },
  { key: '0', text: '0', label: '0', kind: 'num' },
  { key: '.', text: ',', label: 'Coma decimal', kind: 'num' },
  { key: '=', text: '=', label: 'Calcular', kind: 'eq' },
];

/**
 * Calculadora flotante (§2.3). Cerrada es una pestaña de 40×44 pegada al borde derecho; abierta
 * es un panel no modal de 300px (escritorio) o una hoja inferior (`sheet`, en móvil).
 * Con el foco dentro responde al teclado: dígitos, coma, + − × ÷, %, Enter, Retroceso, Supr y Esc.
 */
@Component({
  selector: 'cf-calculator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  styles: `
    :host {
      display: contents;
    }
    .tab {
      position: fixed;
      right: 0;
      bottom: 28px;
      z-index: calc(var(--cf-z-nav, 40) + 5);
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 44px;
      padding: 0;
      border: 0;
      border-radius: 12px 0 0 12px;
      background: var(--cf-surface-raised);
      color: var(--cf-on-raised);
      box-shadow: var(--cf-shadow-menu, 0 6px 20px rgba(16, 32, 27, 0.25));
      opacity: 0.72;
      cursor: pointer;
      transition: opacity 0.15s ease;
    }
    /* La pestaña mide 40px de ancho (diseño); el área táctil llega a 44px sin cambiar su aspecto. */
    .tab::before {
      content: '';
      position: absolute;
      inset: 0 0 0 -4px;
    }
    .tab--sheet {
      bottom: calc(104px + var(--cf-safe-bottom, 0px));
    }
    .tab:hover,
    .tab:focus-visible {
      opacity: 1;
    }
    .tab:focus-visible,
    .key:focus-visible,
    .icon-btn:focus-visible,
    .copy:focus-visible,
    .panel:focus-visible {
      outline: 3px solid var(--cf-focus);
      outline-offset: 2px;
    }
    .host {
      position: fixed;
      z-index: calc(var(--cf-z-nav, 40) + 5);
      right: 20px;
      bottom: 20px;
      width: 300px;
    }
    .host--sheet {
      inset: 0;
      right: 0;
      bottom: 0;
      width: auto;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
    }
    .backdrop {
      position: fixed;
      inset: 0;
      background: rgba(16, 32, 27, 0.35);
    }
    .panel {
      position: relative;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 14px;
      max-height: calc(100dvh - 24px);
      overflow-y: auto;
      border-radius: 20px;
      background: var(--cf-surface-raised);
      color: var(--cf-on-raised);
      box-shadow: var(--cf-shadow-overlay, 0 16px 40px rgba(16, 32, 27, 0.35));
    }
    .host--sheet .panel {
      width: 100%;
      max-width: 520px;
      margin: 0 auto;
      border-radius: 24px 24px 0 0;
      padding-bottom: calc(28px + var(--cf-safe-bottom, 0px));
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .title {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      color: var(--cf-on-raised-2);
    }
    .title cf-icon {
      color: var(--cf-mint);
    }
    .icon-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--cf-tap, 44px);
      height: var(--cf-tap, 44px);
      padding: 0;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: var(--cf-on-raised);
      cursor: pointer;
    }
    .icon-btn:hover {
      background: rgba(242, 245, 240, 0.12);
    }
    .screen {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
      gap: 2px;
      min-height: 58px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(242, 245, 240, 0.06);
    }
    .num {
      font-variant-numeric: tabular-nums;
    }
    .hist {
      max-width: 100%;
      min-height: 16px;
      overflow: hidden;
      font-size: 12px;
      color: var(--cf-on-raised-2);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .main {
      max-width: 100%;
      font-family: var(--cf-font-display, inherit);
      font-weight: 700;
      line-height: 1.1;
      text-align: right;
      overflow-wrap: anywhere;
    }
    .error {
      font-family: var(--cf-font-body, inherit);
      font-size: 14px;
      font-weight: 600;
      color: var(--cf-danger-on-raised, #ffb4a8);
    }
    .keys {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
    }
    .key {
      height: 46px;
      padding: 0;
      border: 0;
      border-radius: 10px;
      font: inherit;
      font-size: 17px;
      font-weight: 600;
      cursor: pointer;
      color: var(--cf-on-raised);
    }
    .host--sheet .key {
      height: 54px;
    }
    .key:hover {
      filter: brightness(1.12);
    }
    .key:active {
      transform: scale(0.97);
    }
    .key--num {
      background: rgba(242, 245, 240, 0.06);
    }
    .key--fn {
      background: rgba(242, 245, 240, 0.12);
    }
    .key--op {
      font-size: 21px;
      background: rgba(61, 220, 151, 0.16);
      color: var(--cf-mint);
    }
    .key--eq {
      background: var(--cf-mint);
      color: #10201b;
    }
    .copy {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      height: var(--cf-tap, 44px);
      border: 1px solid rgba(242, 245, 240, 0.2);
      border-radius: 10px;
      background: transparent;
      color: var(--cf-on-raised);
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .copy--off {
      opacity: 0.5;
      cursor: not-allowed;
    }
    @media (prefers-reduced-motion: reduce) {
      .tab,
      .key {
        transition: none;
      }
      .key:active {
        transform: none;
      }
    }
  `,
  template: `
    @if (!open()) {
      <button
        #tab
        type="button"
        class="tab"
        [class.tab--sheet]="sheet()"
        aria-label="Abrir calculadora"
        title="Calculadora"
        (click)="show()"
      >
        <cf-icon name="calculator" [size]="20" />
      </button>
    } @else {
      <div class="host" [class.host--sheet]="sheet()">
        @if (sheet()) {
          <div class="backdrop" (click)="hide()"></div>
        }
        <section
          #panel
          class="panel"
          role="dialog"
          [attr.aria-modal]="sheet() ? 'true' : 'false'"
          aria-labelledby="cf-calc-h"
          tabindex="-1"
          (keydown)="onKeydown($event)"
        >
          <div class="head">
            <h2 id="cf-calc-h" class="title"><cf-icon name="calculator" [size]="16" />Calculadora</h2>
            <button type="button" class="icon-btn" aria-label="Minimizar calculadora" (click)="hide()">
              <cf-icon name="minus" [size]="18" [strokeWidth]="2" />
            </button>
          </div>

          <div class="screen" role="group" aria-label="Pantalla de la calculadora">
            <span class="num hist">{{ state().history }}</span>
            @if (state().error) {
              <span class="error">{{ state().error }}</span>
            } @else {
              <span class="num main" [style.font-size]="fontSize()">{{ display() }}</span>
              <span class="num hist">{{ preview() }}</span>
            }
          </div>

          <div class="keys">
            @for (k of keys; track k.key) {
              <button
                type="button"
                class="key key--{{ k.kind }}"
                [attr.aria-label]="k.label"
                (mousedown)="$event.preventDefault()"
                (click)="press(k.key)"
              >
                {{ k.text }}
              </button>
            }
          </div>

          <button
            type="button"
            class="copy"
            [class.copy--off]="!canCopy()"
            [attr.aria-disabled]="!canCopy()"
            (mousedown)="$event.preventDefault()"
            (click)="copy()"
          >
            <cf-icon name="copy" [size]="16" />
            {{ copyFailed() ? 'No se pudo copiar' : copied() ? 'Copiado' : 'Copiar resultado' }}
          </button>

          <p class="cf-sr-only" role="status">{{ status() }}</p>
        </section>
      </div>
    }
  `,
})
export class CalculatorComponent {
  private readonly injector = inject(Injector);
  private readonly tab = viewChild<ElementRef<HTMLButtonElement>>('tab');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  /** Hoja inferior (móvil) en vez de panel de escritorio. */
  readonly sheet = input(false, { transform: booleanAttribute });

  protected readonly keys = KEYS;
  protected readonly open = signal(false);
  protected readonly state = signal(CALC_INITIAL);
  protected readonly status = signal('');
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  protected readonly display = computed(() => displayText(this.state()));
  protected readonly preview = computed(() => previewText(this.state()));
  protected readonly canCopy = computed(() => copyValue(this.state()) !== null);
  protected readonly fontSize = computed(() => {
    const n = this.display().length;
    return n <= 9 ? '32px' : n <= 13 ? '26px' : n <= 18 ? '21px' : '17px';
  });

  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copiedTimer));
  }

  protected show(): void {
    this.open.set(true);
    // El foco va al panel: así el teclado físico funciona de inmediato.
    afterNextRender(() => this.panel()?.nativeElement.focus(), { injector: this.injector });
  }

  protected hide(): void {
    this.open.set(false);
    this.status.set('');
    afterNextRender(() => this.tab()?.nativeElement.focus(), { injector: this.injector });
  }

  protected press(key: CalcKey): void {
    this.copied.set(false);
    this.copyFailed.set(false);
    const next = pressKey(this.state(), key);
    this.state.set(next);
    // Solo se anuncia el resultado (o el error), no cada dígito.
    this.status.set(key === '=' ? resultText(next) : '');
  }

  protected async copy(): Promise<void> {
    const value = copyValue(this.state());
    if (value === null) return;
    try {
      await navigator.clipboard.writeText(value);
      this.copied.set(true);
      this.status.set(`Copiado: ${formatNumber(value)}`);
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => this.copied.set(false), 1800);
    } catch {
      // Se ve en el botón (no solo se anuncia): sin permiso o sin contexto seguro el portapapeles falla.
      this.copyFailed.set(true);
      this.status.set('No se pudo copiar. Copia el número de la pantalla.');
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => this.copyFailed.set(false), 2500);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab' && this.sheet()) {
      this.trapTab(event);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    // Enter y espacio sobre un botón con foco activan ese botón, no "=".
    if (target.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ')) return;
    const mapped = keyFromKeyboard(event);
    if (!mapped) return;
    event.preventDefault();
    event.stopPropagation();
    if (mapped === 'close') this.hide();
    else this.press(mapped);
  }

  /** En la hoja modal el foco no sale del panel. */
  private trapTab(event: KeyboardEvent): void {
    const root = this.panel()?.nativeElement;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled])'));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
