import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Notification, NotificationPrefs } from '../../core/models';
import { DialogService } from '../../core/services/dialog.service';
import { NotificationsService } from '../../core/services/notifications.service';
import {
  DUE_DAYS_OPTIONS,
  PREF_ROWS,
  PrefToggleKey,
  dueDaysLabel,
  groupNotifications,
  notifAction,
  notifInfo,
  notifTime,
  notifTypeLabel,
  unreadText,
  withRead,
} from '../../core/utils/notifications';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { SegmentedComponent } from '../../shared/ui/segmented.component';
import { SwitchComponent } from '../../shared/ui/switch.component';

/**
 * Notificaciones (§3): Todas / Sin leer agrupadas en Hoy, Esta semana y Antes, con su acción y
 * "Marcar como leída", más las preferencias de avisos.
 */
@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, IconComponent, RouterLink, SegmentedComponent, SwitchComponent],
})
export class NotificationsComponent implements OnInit {
  private readonly api = inject(NotificationsService);
  private readonly dialog = inject(DialogService);

  protected readonly list = signal<Notification[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly filter = signal<'all' | 'unread'>('all');
  protected readonly busyAll = signal(false);
  protected readonly busyIds = signal<ReadonlySet<string>>(new Set());
  private readonly heading = viewChild<ElementRef<HTMLElement>>('listHeading');

  /** Del servidor: con más avisos que los cargados, la lista sola daría un número menor. */
  protected readonly unreadTotal = toSignal(this.api.unreadCount$, { initialValue: 0 });
  protected readonly lead = computed(() => unreadText(this.unreadTotal()));
  protected readonly visible = computed(() =>
    this.filter() === 'unread' ? this.list().filter(n => !n.read) : this.list(),
  );
  protected readonly groups = computed(() => groupNotifications(this.visible()));
  protected readonly filterOptions = computed(() => [
    { value: 'all', label: 'Todas' },
    { value: 'unread', label: `Sin leer (${this.unreadTotal()})` },
  ]);

  // ── Preferencias ────────────────────────────────────────────────────
  protected readonly prefs = signal<NotificationPrefs | null>(null);
  protected readonly prefsFailed = signal(false);
  protected readonly prefBusy = signal(false);
  protected readonly prefRows = PREF_ROWS;
  protected readonly dueOptions = DUE_DAYS_OPTIONS.map(d => ({ value: String(d), label: dueDaysLabel(d) }));

  protected readonly info = notifInfo;
  protected readonly typeLabel = notifTypeLabel;
  protected readonly time = (n: Notification) => notifTime(n.createdAt);
  protected readonly action = (n: Notification) => notifAction(n.link, 'web');

  constructor(title: Title) {
    title.setTitle('Notificaciones · Control Financiero');
  }

  ngOnInit(): void {
    this.load();
    this.loadPrefs();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getAll().subscribe({
      next: list => {
        this.list.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadFailed.set(true);
      },
    });
    this.api.getUnreadCount().subscribe({ error: () => undefined });
  }

  protected pickFilter(value: string): void {
    this.filter.set(value === 'unread' ? 'unread' : 'all');
  }

  protected markRead(n: Notification, keepFocus = true): void {
    if (n.read || this.busyIds().has(n._id)) return;
    this.busyIds.update(s => new Set(s).add(n._id));
    this.api.markRead(n._id).subscribe({
      next: () => {
        this.busyIds.update(s => {
          const next = new Set(s);
          next.delete(n._id);
          return next;
        });
        this.list.update(l => withRead(l, n._id, new Date().toISOString()));
        // El botón desaparece al marcarla: el foco pasa al título de la lista.
        if (keepFocus) this.heading()?.nativeElement.focus();
      },
      error: () => {
        this.busyIds.update(s => {
          const next = new Set(s);
          next.delete(n._id);
          return next;
        });
        // Al entrar por la acción de la fila ya se está navegando: un diálogo saldría en otra pantalla.
        if (keepFocus) void this.dialog.error('No pudimos marcarla como leída', 'Revisa tu conexión e intenta de nuevo.');
      },
    });
  }

  protected markAll(): void {
    if (this.busyAll() || this.unreadTotal() === 0) return;
    this.busyAll.set(true);
    this.api.markAllRead().subscribe({
      next: () => {
        this.busyAll.set(false);
        const at = new Date().toISOString();
        this.list.update(l => l.map(n => (n.read ? n : { ...n, read: true, readAt: at })));
        this.heading()?.nativeElement.focus();
      },
      error: () => {
        this.busyAll.set(false);
        void this.dialog.error('No pudimos marcar todo como leído', 'Revisa tu conexión e intenta de nuevo.');
      },
    });
  }

  // ── Preferencias ────────────────────────────────────────────────────
  protected loadPrefs(): void {
    this.prefsFailed.set(false);
    this.api.getPreferences().subscribe({
      next: p => this.prefs.set(p),
      error: () => this.prefsFailed.set(true),
    });
  }

  protected setPref(key: PrefToggleKey, value: boolean): void {
    this.savePref({ [key]: value });
  }

  protected setDueDays(value: string): void {
    this.savePref({ dueDaysBefore: Number(value) });
  }

  private savePref(changes: Partial<NotificationPrefs>): void {
    if (this.prefBusy()) return;
    this.prefBusy.set(true);
    this.api.updatePreferences(changes).subscribe({
      next: p => {
        this.prefs.set(p);
        this.prefBusy.set(false);
      },
      error: () => {
        this.prefBusy.set(false);
        void this.dialog.error('No pudimos guardar la preferencia', 'Revisa tu conexión e intenta de nuevo.');
      },
    });
  }
}
