import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  booleanAttribute,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { IconComponent } from './icon.component';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let nextId = 0;
/**
 * Diálogos abiertos, el último es el de arriba (p. ej. hoja "Más" + confirmación de
 * cierre de sesión). Decide quién retiene el foco y cuándo se libera el scroll.
 */
const stack: DialogComponent[] = [];

/**
 * Modal (escritorio) / hoja inferior (< 768px) de §4.
 *
 * Se monta con `@if`: abrir = crear, cerrar = destruir. Al crearse guarda el elemento
 * con foco (el botón que lo abrió), enfoca `[cfAutofocus]` o el primer campo, retiene el
 * foco dentro (Tab y focusin), cierra con Escape o clic en el fondo (salida `dismiss`) y
 * al destruirse devuelve el foco al botón de origen (o a #contenido si ya no existe).
 */
@Component({
  selector: 'cf-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  styleUrl: './dialog.component.scss',
  host: {
    '(keydown)': 'onKeydown($event)',
    '(document:focusin)': 'onDocumentFocusIn($event)',
  },
  template: `
    <div class="cf-dialog__backdrop" (click)="onBackdrop($event)">
      <section
        #panel
        class="cf-dialog"
        tabindex="-1"
        [class.cf-dialog--alert]="kind() === 'alert'"
        [style.max-width.px]="width()"
        [attr.role]="kind() === 'alert' ? 'alertdialog' : 'dialog'"
        aria-modal="true"
        [attr.aria-labelledby]="titleId"
        [attr.aria-describedby]="description() ? descId : null"
      >
        <span class="cf-dialog__handle" aria-hidden="true"></span>
        <ng-content select="[cfDialogIcon]" />
        <header class="cf-dialog__header" [class.cf-dialog__header--hidden]="headingHidden() && !closeButton()">
          <div class="cf-dialog__titles">
            <h2 class="cf-dialog__title" [class.cf-sr-only]="headingHidden()" [id]="titleId">{{ heading() }}</h2>
            @if (description()) {
              <p class="cf-dialog__desc" [id]="descId">{{ description() }}</p>
            }
          </div>
          @if (closeButton()) {
            <button type="button" class="cf-icon-btn" aria-label="Cerrar" (click)="dismiss.emit()">
              <cf-icon name="x" [strokeWidth]="2" />
            </button>
          }
        </header>
        <div class="cf-dialog__body">
          <ng-content />
        </div>
        <ng-content select="[cfDialogFooter]" />
      </section>
    </div>
  `,
})
export class DialogComponent implements AfterViewInit, OnDestroy {
  private readonly doc = inject(DOCUMENT);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly opener = this.doc.activeElement as HTMLElement | null;

  readonly heading = input.required<string>();
  readonly description = input<string>();
  readonly kind = input<'dialog' | 'alert'>('dialog');
  /** Ancho máximo en escritorio (modales 500–560px, confirmaciones 420px). */
  readonly width = input(540);
  readonly closeButton = input(true, { transform: booleanAttribute });
  /** El título se anuncia pero no se ve (p. ej. la hoja "Más" del menú móvil). */
  readonly headingHidden = input(false, { transform: booleanAttribute });
  /** Si es false, el fondo y Escape no cierran (p. ej. mientras se guarda). */
  readonly dismissible = input(true, { transform: booleanAttribute });

  readonly dismiss = output<void>();

  protected readonly titleId = `cf-dialog-title-${++nextId}`;
  protected readonly descId = `cf-dialog-desc-${nextId}`;

  ngAfterViewInit(): void {
    stack.push(this);
    this.doc.body.classList.add('cf-scroll-locked');
    const panel = this.panel().nativeElement;
    const target =
      panel.querySelector<HTMLElement>('[cfAutofocus]') ??
      panel.querySelector<HTMLElement>('.cf-dialog__body ' + FOCUSABLE) ??
      this.focusables()[0] ??
      panel;
    target.focus();
  }

  ngOnDestroy(): void {
    const index = stack.indexOf(this);
    if (index >= 0) stack.splice(index, 1);
    if (stack.length === 0) this.doc.body.classList.remove('cf-scroll-locked');
    // Si el botón de origen ya no existe (p. ej. se borró la fila), el foco va al contenido.
    const fallback = this.doc.getElementById('contenido');
    const target = this.opener?.isConnected ? this.opener : fallback;
    target?.focus();
  }

  /**
   * Retiene el foco: si sale del diálogo de arriba (clic en el fondo no cerrable,
   * lector de pantalla, etc.) vuelve al panel, así Tab y Escape siguen funcionando.
   */
  protected onDocumentFocusIn(event: FocusEvent): void {
    if (stack[stack.length - 1] !== this) return;
    const panel = this.panel().nativeElement;
    const target = event.target as Node | null;
    if (target && !panel.contains(target) && !(target as Element).closest?.('.cf-toasts')) {
      panel.focus();
    }
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && this.dismissible()) this.dismiss.emit();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      // Solo el diálogo de arriba reacciona; no se propaga a los de abajo.
      event.stopPropagation();
      if (this.dismissible()) this.dismiss.emit();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = this.focusables();
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = this.doc.activeElement;
    if (event.shiftKey && (active === first || active === this.panel().nativeElement)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private focusables(): HTMLElement[] {
    return Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === this.doc.activeElement,
    );
  }
}
