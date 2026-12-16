import { Injectable, signal } from '@angular/core';
import type { IconName } from '../../shared/ui/icon.component';

/**
 * Rojo para eliminar o cerrar sesión; ámbar para inactivar (§4, confirmaciones
 * obligatorias); `primary` para acciones que no destruyen nada (p. ej. copiar).
 */
export type ConfirmTone = 'danger' | 'warning' | 'primary';

const DEFAULT_ICON: Record<ConfirmTone, IconName> = {
  danger: 'trash-lines',
  warning: 'alert-triangle',
  primary: 'info',
};

export interface ConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: ConfirmTone;
  /** Resumen del elemento afectado, p. ej. "Supermercado" · "− $ 186.400". */
  detail?: { label: string; value?: string };
  /** Ícono del encabezado; por defecto papelera (rojo) o advertencia (ámbar). */
  icon?: IconName;
}

export interface ConfirmRequest
  extends Required<Omit<ConfirmOptions, 'detail' | 'text' | 'icon'>> {
  text: string;
  detail?: ConfirmOptions['detail'];
  icon: IconName;
  resolve: (ok: boolean) => void;
}

export interface Toast {
  id: number;
  kind: 'success' | 'error';
  title: string;
  text: string;
}

const SUCCESS_MS = 4000;

/**
 * Confirmaciones (alertdialog) y avisos. Reemplaza SweetAlert2 conservando la API
 * anterior: `confirm(title, text, confirmText)`, `success(title, text)`, `error(title, text)`.
 * Lo dibuja `DialogHostComponent`, montado una vez en la raíz de la app.
 */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private nextToastId = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly onToastClosed = new Map<number, () => void>();

  readonly pendingConfirm = signal<ConfirmRequest | null>(null);
  readonly toasts = signal<readonly Toast[]>([]);

  confirm(title: string, text?: string, confirmText?: string): Promise<boolean>;
  confirm(options: ConfirmOptions): Promise<boolean>;
  confirm(titleOrOptions: string | ConfirmOptions, text = '', confirmText = 'Eliminar'): Promise<boolean> {
    const opts: ConfirmOptions =
      typeof titleOrOptions === 'string' ? { title: titleOrOptions, text, confirmText } : titleOrOptions;

    // Una confirmación nueva reemplaza a la anterior, que se da por cancelada.
    this.pendingConfirm()?.resolve(false);

    return new Promise<boolean>((resolve) => {
      this.pendingConfirm.set({
        title: opts.title,
        text: opts.text ?? '',
        confirmText: opts.confirmText ?? 'Eliminar',
        cancelText: opts.cancelText ?? 'Cancelar',
        tone: opts.tone ?? 'danger',
        detail: opts.detail,
        icon: opts.icon ?? DEFAULT_ICON[opts.tone ?? 'danger'],
        resolve: (ok) => {
          this.pendingConfirm.set(null);
          resolve(ok);
        },
      });
    });
  }

  /** Aviso verde (región `role="status"`). Se cierra solo; la promesa se cumple al cerrarse. */
  success(title: string, text = ''): Promise<void> {
    return this.pushToast('success', title, text);
  }

  /**
   * Aviso de error (región `role="alert"`). No se cierra solo (WCAG 2.2.1): queda hasta
   * que la persona lo cierre.
   */
  error(title: string, text = ''): Promise<void> {
    return this.pushToast('error', title, text);
  }

  /** Pausa el cierre automático mientras el aviso tiene el mouse encima o el foco. */
  holdToast(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }

  /** Reanuda el cierre automático (solo avisos de éxito). */
  releaseToast(id: number): void {
    const toast = this.toasts().find((t) => t.id === id);
    if (toast?.kind !== 'success' || this.timers.has(id)) return;
    this.timers.set(
      id,
      setTimeout(() => this.dismissToast(id), SUCCESS_MS),
    );
  }

  dismissToast(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.toasts.update((list) => list.filter((t) => t.id !== id));
    this.onToastClosed.get(id)?.();
    this.onToastClosed.delete(id);
  }

  private pushToast(kind: Toast['kind'], title: string, text: string): Promise<void> {
    const id = ++this.nextToastId;
    this.toasts.update((list) => [...list, { id, kind, title, text }]);
    return new Promise<void>((resolve) => {
      this.onToastClosed.set(id, resolve);
      this.releaseToast(id);
    });
  }
}
