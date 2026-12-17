import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { BillItem, Category, MONTH_NAMES } from '../../core/models';
import { BillItemsService } from '../../core/services/bill-items.service';
import { CategoriesService } from '../../core/services/categories.service';
import { DialogService } from '../../core/services/dialog.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import {
  AgendaBill,
  AgendaTab,
  BillFormErrors,
  MAX_BILL_NAME,
  agendaTotals,
  billCategory,
  billState,
  calendarCells,
  dayAria,
  dayRef,
  defaultBillDate,
  groupAgenda,
  hasBillErrors,
  monthBounds,
  monthWord,
  nextPayment,
  stateLabel,
  tabCounts,
  validateBill,
} from '../../core/utils/agenda';
import { formatAmountInput, formatMoney, parseAmount, shiftMonth } from '../../core/utils/movements';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/**
 * Agenda de pagos (§4): KPIs del mes, lista agrupada Vencidos / Próximos / Pagados, calendario
 * que empieza el lunes (tocar un día filtra), próximo pago, "Traer recurrentes" y el formulario
 * de pago en un modal. El estado de cada pago se calcula con la fecha de hoy.
 */
@Component({
  selector: 'app-agenda',
  templateUrl: './agenda.component.html',
  styleUrls: ['./agenda.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DialogComponent,
    EmptyStateComponent,
    IconComponent,
    KpiCardComponent,
    ProgressBarComponent,
    RouterLink,
    SegmentedComponent,
  ],
})
export class AgendaComponent implements OnInit {
  private readonly api = inject(BillItemsService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly dialog = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formatMoney = formatMoney;
  protected readonly weekdays = WEEKDAYS;
  protected readonly maxName = MAX_BILL_NAME;

  protected readonly today = signal(dayRef());
  protected readonly year = signal(this.today().year);
  protected readonly month = signal(this.today().month);
  protected readonly monthLabel = computed(() => `${MONTH_NAMES[this.month() - 1]} ${this.year()}`);

  protected readonly bills = signal<AgendaBill[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;
  private loadedKey = '';

  protected readonly tab = signal<AgendaTab>('pending');
  protected readonly dayFilter = signal<number | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly bringing = signal(false);

  protected readonly totals = computed(() => agendaTotals(this.bills(), this.today()));
  protected readonly counts = computed(() => tabCounts(this.bills()));
  protected readonly tabOptions = computed<SegmentOption<AgendaTab>[]>(() => [
    { value: 'pending', label: 'Por pagar', count: this.counts().pending },
    { value: 'paid', label: 'Pagados', count: this.counts().paid },
    { value: 'all', label: 'Todos', count: this.counts().all },
  ]);
  protected readonly groups = computed(() => groupAgenda(this.bills(), this.today(), this.tab(), this.dayFilter()));
  protected readonly cells = computed(() => calendarCells(this.year(), this.month(), this.bills(), this.today()));
  protected readonly next = computed(() => nextPayment(this.bills(), this.today()));

  // ── Formulario ──────────────────────────────────────────────────────
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<AgendaBill | null>(null);
  protected readonly fName = signal('');
  protected readonly fAmount = signal('');
  protected readonly fDate = signal('');
  protected readonly fCategory = signal('');
  protected readonly fRepeat = signal(false);
  protected readonly fPaid = signal(false);
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');

  protected readonly bounds = computed(() => monthBounds(this.year(), this.month()));
  protected readonly errors = computed<BillFormErrors>(() =>
    validateBill(
      {
        name: this.fName(),
        amount: this.fAmount(),
        date: this.fDate(),
        categoryId: this.fCategory(),
        repeat: this.fRepeat(),
        paid: this.fPaid(),
      },
      this.year(),
      this.month(),
    ),
  );
  /** Categorías de gasto activas, más la actual del pago si ya está inactiva. */
  protected readonly formCategories = computed(() => {
    const list = this.categories().map(c => ({ id: c._id, name: c.name }));
    const current = this.editing() ? billCategory(this.editing()!) : null;
    if (current && !list.some(c => c.id === current._id)) list.push({ id: current._id, name: `${current.name} (inactiva)` });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });

  constructor(title: Title) {
    title.setTitle('Agenda de pagos · Control Financiero');
    // El estado de cada pago depende de "hoy": se reevalúa si cambia el día con la pantalla abierta.
    const timer = setInterval(() => this.refreshToday(), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    this.categoriesApi.getActive('expense').subscribe({
      next: list => this.categories.set(list),
      error: () =>
        void this.dialog.error('No pudimos cargar las categorías', 'Recarga la página para elegir una categoría.'),
    });
    this.load();
  }

  private refreshToday(): void {
    const now = dayRef();
    const cur = this.today();
    if (now.day !== cur.day || now.month !== cur.month || now.year !== cur.year) this.today.set(now);
  }

  protected load(silent = false): void {
    this.refreshToday();
    const seq = ++this.loadSeq;
    const key = `${this.year()}-${this.month()}`;
    if (!silent) this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getByMonth(this.year(), this.month()).subscribe({
      next: rows => {
        if (seq !== this.loadSeq) return;
        this.bills.set(rows as unknown as AgendaBill[]);
        this.loadedKey = key;
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        // Si la lista en pantalla es de otro mes, no se muestra como si fuera este.
        if (silent && this.loadedKey === key) void this.dialog.error('No pudimos actualizar la agenda', 'Revisa tu conexión e intenta de nuevo.');
        else this.loadFailed.set(true);
      },
    });
  }

  protected changeMonth(delta: number): void {
    const next = shiftMonth(this.year(), this.month(), delta);
    this.year.set(next.year);
    this.month.set(next.month);
    this.dayFilter.set(null);
    this.load();
  }

  protected pickDay(day: number): void {
    const selecting = this.dayFilter() !== day;
    this.dayFilter.set(selecting ? day : null);
    // Si el día elegido solo tiene pagos de otra pestaña, se muestran todos.
    if (selecting && this.groups().length === 0) this.tab.set('all');
  }

  protected state(bill: AgendaBill) {
    return billState(bill, this.today());
  }
  protected label(bill: AgendaBill): string {
    return stateLabel(bill, this.today());
  }
  protected catName(bill: AgendaBill): string {
    return billCategory(bill)?.name ?? 'Sin categoría';
  }
  protected dayText(bill: AgendaBill): string {
    return `${bill.dueDay} ${monthWord(bill.month).slice(0, 3)}`;
  }
  protected aria(cell: { day: number; count: number; dot: unknown; isToday: boolean }): string {
    return dayAria(cell as never, this.month());
  }

  protected get nextWhen(): string {
    const n = this.next();
    return n ? `${this.label(n)} · ${this.dayText(n)}` : '';
  }

  protected get emptyText(): string {
    if (this.dayFilter() !== null) return `No hay pagos con este filtro el día ${this.dayFilter()}.`;
    if (this.tab() === 'paid') return 'Aún no has marcado pagos este mes.';
    if (this.tab() === 'pending' && this.bills().length > 0) return 'Todo al día. No tienes pagos pendientes.';
    return `Aún no hay pagos en ${this.monthLabel()}.`;
  }

  // ── Marcar pagado / deshacer ────────────────────────────────────────
  protected togglePaid(bill: AgendaBill): void {
    if (this.busyId()) return;
    this.busyId.set(bill._id);
    this.api.setPaid(bill._id, bill.status !== 'paid').subscribe({
      next: updated => {
        this.busyId.set(null);
        // Se actualiza la fila al instante; la lista completa se recarga en segundo plano.
        this.bills.update(list => list.map(b => (b._id === bill._id ? { ...b, status: updated.status } : b)));
        this.load(true);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        void this.dialog.error('No se pudo actualizar el pago', apiErrorMessage(err, 'Intenta de nuevo.'));
      },
    });
  }

  // ── Crear / editar ──────────────────────────────────────────────────
  protected openNew(): void {
    this.editing.set(null);
    this.fName.set('');
    this.fAmount.set('');
    this.fDate.set(defaultBillDate(this.year(), this.month(), this.today()));
    this.fCategory.set('');
    this.fRepeat.set(false);
    this.fPaid.set(false);
    this.openForm();
  }

  protected openEdit(bill: AgendaBill): void {
    this.editing.set(bill);
    this.fName.set(bill.name);
    this.fAmount.set(formatAmountInput(String(Math.round(bill.amount))));
    this.fDate.set(`${bill.year}-${String(bill.month).padStart(2, '0')}-${String(bill.dueDay).padStart(2, '0')}`);
    this.fCategory.set(billCategory(bill)?._id ?? '');
    this.fRepeat.set(bill.isRecurring);
    this.fPaid.set(bill.status === 'paid');
    this.openForm();
  }

  private openForm(): void {
    this.tried.set(false);
    this.serverError.set('');
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    if (!this.saving()) this.formOpen.set(false);
  }

  protected onAmount(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.fAmount.set(input.value);
    this.serverError.set('');
  }
  protected onName(event: Event): void {
    this.fName.set((event.target as HTMLInputElement).value);
    this.serverError.set('');
  }
  protected onDate(event: Event): void {
    this.fDate.set((event.target as HTMLInputElement).value);
  }
  protected onCategory(event: Event): void {
    this.fCategory.set((event.target as HTMLSelectElement).value);
    this.serverError.set('');
  }
  protected onCheck(target: 'repeat' | 'paid', event: Event): void {
    (target === 'repeat' ? this.fRepeat : this.fPaid).set((event.target as HTMLInputElement).checked);
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    if (hasBillErrors(this.errors())) return;

    const body = {
      name: this.fName().trim(),
      amount: parseAmount(this.fAmount()),
      dueDay: Number(this.fDate().slice(8, 10)),
      year: this.year(),
      month: this.month(),
      isRecurring: this.fRepeat(),
      paid: this.fPaid(),
      notes: this.editing()?.notes ?? '',
      // null = "Sin categoría" (al editar, quita la anterior).
      categoryId: this.fCategory() || null,
    };
    const editing = this.editing();
    this.saving.set(true);
    this.serverError.set('');
    const request = editing ? this.api.update(editing._id, body as Partial<BillItem>) : this.api.create(body as Partial<BillItem>);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        void this.dialog.success(
          editing ? 'Pago actualizado' : 'Pago agregado a la agenda',
          `${body.name} por ${formatMoney(body.amount)}.`,
        );
        this.load(true);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err, 'No pudimos guardar. Intenta de nuevo.'));
      },
    });
  }

  // ── Eliminar ────────────────────────────────────────────────────────
  protected async confirmDelete(bill: AgendaBill): Promise<void> {
    const ok = await this.dialog.confirm({
      title: '¿Eliminar este pago?',
      text: 'Se quitará de la agenda de este mes. Si viene de un recurrente, la regla sigue activa para los próximos meses.',
      confirmText: 'Eliminar pago',
      tone: 'danger',
      detail: { label: bill.name, value: `${formatMoney(bill.amount)} · ${this.dayText(bill)}` },
    });
    if (!ok) return;
    this.api.delete(bill._id).subscribe({
      next: () => {
        void this.dialog.success('Pago eliminado de la agenda', bill.name);
        this.load(true);
      },
      error: (err: unknown) =>
        void this.dialog.error('No se pudo eliminar', apiErrorMessage(err, 'Intenta de nuevo en unos segundos.')),
    });
  }

  // ── Traer recurrentes ───────────────────────────────────────────────
  protected bringRecurring(): void {
    if (this.bringing()) return;
    this.bringing.set(true);
    this.api.bringRecurring(this.year(), this.month()).subscribe({
      next: ({ copied }) => {
        this.bringing.set(false);
        void this.dialog.success(
          copied > 0 ? 'Recurrentes traídos' : 'Nada por traer',
          copied > 0
            ? `Se agregaron ${copied} ${copied === 1 ? 'pago' : 'pagos'} del mes anterior.`
            : 'Los pagos recurrentes del mes anterior ya están en esta agenda.',
        );
        if (copied > 0) this.load(true);
      },
      error: (err: unknown) => {
        this.bringing.set(false);
        void this.dialog.error('No se pudieron traer los recurrentes', apiErrorMessage(err, 'Intenta de nuevo.'));
      },
    });
  }
}
