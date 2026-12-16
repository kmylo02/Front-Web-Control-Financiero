import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DialogService } from '../../core/services/dialog.service';
import { DialogComponent } from './dialog.component';
import { IconComponent } from './icon.component';

/** Dibuja las confirmaciones y avisos de DialogService. Se monta una sola vez en App. */
@Component({
  selector: 'cf-dialog-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent, IconComponent, NgTemplateOutlet],
  styleUrl: './dialog-host.component.scss',
  template: `
    @if (dialogs.pendingConfirm(); as req) {
      <cf-dialog
        kind="alert"
        [heading]="req.title"
        [description]="req.text"
        [width]="420"
        [closeButton]="false"
        (dismiss)="req.resolve(false)"
      >
        <span
          cfDialogIcon
          class="cf-dialog-icon"
          [class.cf-dialog-icon--warning]="req.tone === 'warning'"
          [class.cf-dialog-icon--primary]="req.tone === 'primary'"
        >
          <cf-icon [name]="req.icon" [size]="24" />
        </span>
        @if (req.detail; as d) {
          <div class="cf-dialog-detail">
            <span>{{ d.label }}</span>
            @if (d.value) {
              <span class="cf-num">{{ d.value }}</span>
            }
          </div>
        }
        <div cfDialogFooter class="cf-dialog-actions">
          <!-- §4: el foco inicial va a Cancelar. -->
          <button type="button" class="cf-btn cf-btn--secondary" cfAutofocus (click)="req.resolve(false)">
            {{ req.cancelText }}
          </button>
          <button
            type="button"
            class="cf-btn"
            [class.cf-btn--danger]="req.tone === 'danger'"
            [class.cf-btn--warning]="req.tone === 'warning'"
            [class.cf-btn--primary]="req.tone === 'primary'"
            (click)="req.resolve(true)"
          >
            {{ req.confirmText }}
          </button>
        </div>
      </cf-dialog>
    }

    <!--
      Dos regiones vivas siempre presentes (una por tipo), sin roles anidados: así los
      lectores de pantalla anuncian cada aviso una sola vez.
    -->
    <div class="cf-toasts">
      <div class="cf-toasts__region" role="alert">
        @for (t of errors(); track t.id) {
          <ng-container [ngTemplateOutlet]="toast" [ngTemplateOutletContext]="{ $implicit: t }" />
        }
      </div>
      <div class="cf-toasts__region" role="status">
        @for (t of successes(); track t.id) {
          <ng-container [ngTemplateOutlet]="toast" [ngTemplateOutletContext]="{ $implicit: t }" />
        }
      </div>
    </div>

    <ng-template #toast let-t>
      <div
        class="cf-toast"
        [class.cf-toast--error]="t.kind === 'error'"
        (mouseenter)="dialogs.holdToast(t.id)"
        (mouseleave)="dialogs.releaseToast(t.id)"
        (focusin)="dialogs.holdToast(t.id)"
        (focusout)="dialogs.releaseToast(t.id)"
      >
        <cf-icon [name]="t.kind === 'error' ? 'alert-circle' : 'check'" [size]="18" [strokeWidth]="2.2" />
        <p class="cf-toast__text">
          <strong>{{ t.title }}</strong>
          @if (t.text) {
            <span>{{ t.text }}</span>
          }
        </p>
        <button
          type="button"
          class="cf-icon-btn cf-toast__close"
          aria-label="Cerrar aviso"
          (click)="dialogs.dismissToast(t.id)"
        >
          <cf-icon name="x" [size]="16" [strokeWidth]="2" />
        </button>
      </div>
    </ng-template>
  `,
})
export class DialogHostComponent {
  protected readonly dialogs = inject(DialogService);
  protected readonly errors = computed(() => this.dialogs.toasts().filter((t) => t.kind === 'error'));
  protected readonly successes = computed(() =>
    this.dialogs.toasts().filter((t) => t.kind === 'success'),
  );
}
